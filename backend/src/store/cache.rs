//! SQLite cache: models, tags, changelog, per-gateway health.
//!
//! Everything the catalog needs offline lives here. API keys never touch this file.

use crate::providers::ModelItem;
use crate::store::tags::{db, IGNORE};
use rusqlite::Connection;
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};
use std::path::Path;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct Cache {
    conn: Arc<Mutex<Connection>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Tag {
    pub id: i64,
    pub name: String,
    pub builtin: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct ModelRow {
    pub pk: i64,
    pub gateway_id: String,
    pub model_id: String,
    pub owner: Option<String>,
    pub api_created: Option<i64>,
    pub first_seen: i64,
    pub last_seen: i64,
    pub removed_at: Option<i64>,
    pub context_length: Option<i64>,
    pub pricing_prompt: Option<f64>,
    pub pricing_completion: Option<f64>,
    pub param_size: Option<String>,
    pub quantization: Option<String>,
    pub disk_size: Option<i64>,
    pub alias: Option<String>,
    pub note: Option<String>,
    pub last_ping_at: Option<i64>,
    pub last_ping_ms: Option<i64>,
    pub last_ping_ok: Option<bool>,
    pub last_ping_error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct WatchRule {
    pub id: i64,
    pub pattern: String,
    pub gateway_id: Option<String>,
    pub notify: bool,
    pub created_at: i64,
}

#[derive(Debug, Clone, Default, Serialize)]
pub struct GatewayStatus {
    pub last_success_at: Option<i64>,
    pub last_error_at: Option<i64>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChangeEntry {
    pub id: i64,
    pub gateway_id: String,
    pub model_id: String,
    pub change: String,
    pub at: i64,
    pub ack: bool,
}

#[derive(Debug, Default, Clone, Serialize)]
pub struct DiffSummary {
    /// First-ever fetch of a gateway (import, not "new models": no changelog, no toast).
    pub imported: bool,
    pub added: Vec<String>,
    pub removed: Vec<String>,
    pub returned: Vec<String>,
    pub total: usize,
}

impl Cache {
    pub fn open(path: &Path) -> rusqlite::Result<Cache> {
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        Self::migrate(&conn)?;
        Ok(Cache { conn: Arc::new(Mutex::new(conn)) })
    }

    fn migrate(conn: &Connection) -> rusqlite::Result<()> {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS models (
                pk         INTEGER PRIMARY KEY AUTOINCREMENT,
                gateway_id TEXT NOT NULL,
                model_id   TEXT NOT NULL,
                owner      TEXT,
                api_created INTEGER,
                first_seen INTEGER NOT NULL,
                last_seen  INTEGER NOT NULL,
                removed_at INTEGER,
                UNIQUE(gateway_id, model_id)
            );
            CREATE INDEX IF NOT EXISTS idx_models_gw ON models(gateway_id, model_id);
            CREATE INDEX IF NOT EXISTS idx_models_first ON models(first_seen);

            CREATE TABLE IF NOT EXISTS tags (
                id      INTEGER PRIMARY KEY AUTOINCREMENT,
                name    TEXT NOT NULL UNIQUE,
                builtin INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS gateway_tags (
                gateway_id TEXT NOT NULL,
                tag_id     INTEGER NOT NULL,
                PRIMARY KEY (gateway_id, tag_id)
            );

            CREATE TABLE IF NOT EXISTS model_tags (
                model_pk INTEGER NOT NULL,
                tag_id   INTEGER NOT NULL,
                PRIMARY KEY (model_pk, tag_id)
            );

            CREATE TABLE IF NOT EXISTS changelog (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                gateway_id TEXT NOT NULL,
                model_id   TEXT NOT NULL,
                change     TEXT NOT NULL,
                at         INTEGER NOT NULL,
                ack        INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_changelog_at ON changelog(at DESC);

            CREATE TABLE IF NOT EXISTS gateway_status (
                gateway_id      TEXT PRIMARY KEY,
                last_success_at INTEGER,
                last_error_at   INTEGER,
                last_error      TEXT
            );

            CREATE TABLE IF NOT EXISTS watch_rules (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                pattern    TEXT NOT NULL UNIQUE,
                gateway_id TEXT,
                notify     INTEGER NOT NULL DEFAULT 1,
                created_at INTEGER NOT NULL
            );",
        )?;
        Self::ensure_model_columns(conn)?;
        for name in ["favorite", IGNORE] {
            conn.execute(
                "INSERT OR IGNORE INTO tags (name, builtin) VALUES (?1, 1)",
                [name],
            )?;
        }
        Ok(())
    }

    fn ensure_model_columns(conn: &Connection) -> rusqlite::Result<()> {
        let mut stmt = conn.prepare("PRAGMA table_info(models)")?;
        let existing: std::collections::HashSet<String> = stmt
            .query_map([], |r| r.get::<_, String>(1))?
            .filter_map(|r| r.ok())
            .collect();
        let additions = [
            ("context_length", "INTEGER"),
            ("pricing_prompt", "REAL"),
            ("pricing_completion", "REAL"),
            ("param_size", "TEXT"),
            ("quantization", "TEXT"),
            ("disk_size", "INTEGER"),
            ("alias", "TEXT"),
            ("note", "TEXT"),
            ("last_ping_at", "INTEGER"),
            ("last_ping_ms", "INTEGER"),
            ("last_ping_ok", "INTEGER"),
            ("last_ping_error", "TEXT"),
        ];
        for (col, ty) in additions {
            if !existing.contains(col) {
                conn.execute(&format!("ALTER TABLE models ADD COLUMN {col} {ty}"), [])?;
            }
        }
        Ok(())
    }

    pub(crate) fn lock(&self) -> std::sync::MutexGuard<'_, Connection> {
        self.conn.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// Apply a fetched model list against the cache and record the changelog.
    pub fn apply_fetch(
        &self,
        gateway_id: &str,
        items: &[ModelItem],
        now: i64,
    ) -> Result<DiffSummary, String> {
        let mut fetched: BTreeMap<String, &ModelItem> = BTreeMap::new();
        for it in items {
            if !it.id.is_empty() {
                fetched.insert(it.id.clone(), it);
            }
        }

        let mut conn = self.lock();
        let tx = conn.transaction().map_err(db)?;
        let existing: HashMap<String, Option<i64>> = {
            let mut stmt = tx
                .prepare("SELECT model_id, removed_at FROM models WHERE gateway_id = ?1")
                .map_err(db)?;
            let rows = stmt
                .query_map([gateway_id], |r| {
                    Ok((r.get::<_, String>(0)?, r.get::<_, Option<i64>>(1)?))
                })
                .map_err(db)?;
            rows.filter_map(|r| r.ok()).collect()
        };

        let mut summary = DiffSummary { total: fetched.len(), ..Default::default() };
        let ids: std::collections::HashSet<String> = fetched.keys().cloned().collect();
        let d = crate::diff::compute(&existing, &ids);

        if existing.is_empty() {
            summary.imported = true;
            for it in fetched.values() {
                tx.execute(
                    "INSERT INTO models (gateway_id, model_id, owner, api_created, first_seen, last_seen)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
                    rusqlite::params![gateway_id, it.id, it.owner, it.api_created, now],
                )
                .map_err(db)?;
            }
        } else {
            for id in &d.added {
                let it = fetched[id];
                tx.execute(
                    "INSERT INTO models (gateway_id, model_id, owner, api_created, first_seen, last_seen)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
                    rusqlite::params![gateway_id, id, it.owner, it.api_created, now],
                )
                .map_err(db)?;
                tx.execute(
                    "INSERT INTO changelog (gateway_id, model_id, change, at) VALUES (?1, ?2, 'added', ?3)",
                    rusqlite::params![gateway_id, id, now],
                )
                .map_err(db)?;
            }
            for id in &d.removed {
                tx.execute(
                    "UPDATE models SET removed_at = ?1 WHERE gateway_id = ?2 AND model_id = ?3 AND removed_at IS NULL",
                    rusqlite::params![now, gateway_id, id],
                )
                .map_err(db)?;
                tx.execute(
                    "INSERT INTO changelog (gateway_id, model_id, change, at) VALUES (?1, ?2, 'removed', ?3)",
                    rusqlite::params![gateway_id, id, now],
                )
                .map_err(db)?;
            }
            for id in &d.returned {
                tx.execute(
                    "UPDATE models SET removed_at = NULL WHERE gateway_id = ?1 AND model_id = ?2",
                    rusqlite::params![gateway_id, id],
                )
                .map_err(db)?;
                tx.execute(
                    "INSERT INTO changelog (gateway_id, model_id, change, at) VALUES (?1, ?2, 'returned', ?3)",
                    rusqlite::params![gateway_id, id, now],
                )
                .map_err(db)?;
            }
        }

        {
            let mut stmt = tx
                .prepare(
                    "UPDATE models SET last_seen = ?1,
                        owner = COALESCE(?2, owner),
                        api_created = COALESCE(?3, api_created),
                        context_length = COALESCE(?4, context_length),
                        pricing_prompt = COALESCE(?5, pricing_prompt),
                        pricing_completion = COALESCE(?6, pricing_completion),
                        param_size = COALESCE(?7, param_size),
                        quantization = COALESCE(?8, quantization),
                        disk_size = COALESCE(?9, disk_size)
                     WHERE gateway_id = ?10 AND model_id = ?11",
                )
                .map_err(db)?;
            for it in fetched.values() {
                stmt.execute(rusqlite::params![
                    now,
                    it.owner,
                    it.api_created,
                    it.context_length,
                    it.pricing_prompt,
                    it.pricing_completion,
                    it.param_size,
                    it.quantization,
                    it.disk_size,
                    gateway_id,
                    it.id
                ])
                .map_err(db)?;
            }
        }
        tx.commit().map_err(db)?;
        summary.added = d.added;
        summary.removed = d.removed;
        summary.returned = d.returned;
        Ok(summary)
    }

    pub fn all_models(&self) -> Result<Vec<ModelRow>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare(
                "SELECT pk, gateway_id, model_id, owner, api_created, first_seen, last_seen, removed_at,
                        context_length, pricing_prompt, pricing_completion,
                        param_size, quantization, disk_size,
                        alias, note,
                        last_ping_at, last_ping_ms, last_ping_ok, last_ping_error
                 FROM models ORDER BY model_id COLLATE NOCASE",
            )
            .map_err(db)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(ModelRow {
                    pk: r.get(0)?,
                    gateway_id: r.get(1)?,
                    model_id: r.get(2)?,
                    owner: r.get(3)?,
                    api_created: r.get(4)?,
                    first_seen: r.get(5)?,
                    last_seen: r.get(6)?,
                    removed_at: r.get(7)?,
                    context_length: r.get(8)?,
                    pricing_prompt: r.get(9)?,
                    pricing_completion: r.get(10)?,
                    param_size: r.get(11)?,
                    quantization: r.get(12)?,
                    disk_size: r.get(13)?,
                    alias: r.get(14)?,
                    note: r.get(15)?,
                    last_ping_at: r.get(16)?,
                    last_ping_ms: r.get(17)?,
                    last_ping_ok: r.get::<_, Option<i64>>(18)?.map(|v| v != 0),
                    last_ping_error: r.get(19)?,
                })
            })
            .map_err(db)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn get_model(&self, model_pk: i64) -> Result<Option<ModelRow>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare(
                "SELECT pk, gateway_id, model_id, owner, api_created, first_seen, last_seen, removed_at,
                        context_length, pricing_prompt, pricing_completion,
                        param_size, quantization, disk_size,
                        alias, note,
                        last_ping_at, last_ping_ms, last_ping_ok, last_ping_error
                 FROM models WHERE pk = ?1",
            )
            .map_err(db)?;
        let mut rows = stmt
            .query_map([model_pk], |r| {
                Ok(ModelRow {
                    pk: r.get(0)?,
                    gateway_id: r.get(1)?,
                    model_id: r.get(2)?,
                    owner: r.get(3)?,
                    api_created: r.get(4)?,
                    first_seen: r.get(5)?,
                    last_seen: r.get(6)?,
                    removed_at: r.get(7)?,
                    context_length: r.get(8)?,
                    pricing_prompt: r.get(9)?,
                    pricing_completion: r.get(10)?,
                    param_size: r.get(11)?,
                    quantization: r.get(12)?,
                    disk_size: r.get(13)?,
                    alias: r.get(14)?,
                    note: r.get(15)?,
                    last_ping_at: r.get(16)?,
                    last_ping_ms: r.get(17)?,
                    last_ping_ok: r.get::<_, Option<i64>>(18)?.map(|v| v != 0),
                    last_ping_error: r.get(19)?,
                })
            })
            .map_err(db)?;
        match rows.next() {
            Some(Ok(row)) => Ok(Some(row)),
            Some(Err(e)) => Err(db(e)),
            None => Ok(None),
        }
    }

    pub fn set_model_annotation(
        &self,
        model_pk: i64,
        alias: Option<&str>,
        note: Option<&str>,
    ) -> Result<(), String> {
        let alias = alias.map(str::trim).filter(|s| !s.is_empty());
        let note = note.map(str::trim).filter(|s| !s.is_empty());
        let conn = self.lock();
        conn.execute(
            "UPDATE models SET alias = ?1, note = ?2 WHERE pk = ?3",
            rusqlite::params![alias, note, model_pk],
        )
        .map_err(db)?;
        Ok(())
    }

    pub fn set_model_ping(
        &self,
        model_pk: i64,
        at: i64,
        latency_ms: Option<i64>,
        ok: bool,
        error: Option<&str>,
    ) -> Result<(), String> {
        let conn = self.lock();
        conn.execute(
            "UPDATE models SET last_ping_at = ?1, last_ping_ms = ?2, last_ping_ok = ?3, last_ping_error = ?4
             WHERE pk = ?5",
            rusqlite::params![at, latency_ms, if ok { 1i64 } else { 0i64 }, error, model_pk],
        )
        .map_err(db)?;
        Ok(())
    }

    pub fn watch_rules(&self) -> Result<Vec<WatchRule>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare(
                "SELECT id, pattern, gateway_id, notify, created_at FROM watch_rules
                 ORDER BY created_at DESC, id DESC",
            )
            .map_err(db)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(WatchRule {
                    id: r.get(0)?,
                    pattern: r.get(1)?,
                    gateway_id: r.get(2)?,
                    notify: r.get::<_, i64>(3)? != 0,
                    created_at: r.get(4)?,
                })
            })
            .map_err(db)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn create_watch_rule(
        &self,
        pattern: &str,
        gateway_id: Option<&str>,
        notify: bool,
        now: i64,
    ) -> Result<i64, String> {
        let cleaned = pattern.trim();
        if cleaned.is_empty() {
            return Err("Watch pattern cannot be empty".into());
        }
        let gw = gateway_id.map(str::trim).filter(|s| !s.is_empty());
        let conn = self.lock();
        conn.execute(
            "INSERT INTO watch_rules (pattern, gateway_id, notify, created_at)
             VALUES (?1, ?2, ?3, ?4)",
            rusqlite::params![cleaned, gw, if notify { 1i64 } else { 0i64 }, now],
        )
        .map_err(|e| {
            if e.to_string().contains("UNIQUE") {
                format!("Watch rule \"{cleaned}\" already exists")
            } else {
                db(e)
            }
        })?;
        Ok(conn.last_insert_rowid())
    }

    pub fn delete_watch_rule(&self, id: i64) -> Result<(), String> {
        let conn = self.lock();
        conn.execute("DELETE FROM watch_rules WHERE id = ?1", [id])
            .map_err(db)?;
        Ok(())
    }

    pub fn set_watch_rule_notify(&self, id: i64, notify: bool) -> Result<(), String> {
        let conn = self.lock();
        conn.execute(
            "UPDATE watch_rules SET notify = ?1 WHERE id = ?2",
            rusqlite::params![if notify { 1i64 } else { 0i64 }, id],
        )
        .map_err(db)?;
        Ok(())
    }

    pub fn tags(&self) -> Result<Vec<Tag>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare("SELECT id, name, builtin FROM tags ORDER BY builtin DESC, name COLLATE NOCASE")
            .map_err(db)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(Tag { id: r.get(0)?, name: r.get(1)?, builtin: r.get::<_, i64>(2)? != 0 })
            })
            .map_err(db)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn model_tag_links(&self) -> Result<Vec<(i64, i64, String)>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare(
                "SELECT mt.model_pk, mt.tag_id, t.name FROM model_tags mt JOIN tags t ON t.id = mt.tag_id",
            )
            .map_err(db)?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, String>(2)?)))
            .map_err(db)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn gateway_tags(&self) -> Result<HashMap<String, Vec<i64>>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare("SELECT gateway_id, tag_id FROM gateway_tags")
            .map_err(db)?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
            .map_err(db)?;
        let mut map: HashMap<String, Vec<i64>> = HashMap::new();
        for r in rows.filter_map(|r| r.ok()) {
            map.entry(r.0).or_default().push(r.1);
        }
        Ok(map)
    }

    pub fn tag_model_count(&self, tag_id: i64) -> Result<i64, String> {
        let conn = self.lock();
        conn.query_row(
            "SELECT COUNT(*) FROM model_tags mt
             JOIN models m ON m.pk = mt.model_pk
             WHERE mt.tag_id = ?1 AND m.removed_at IS NULL
               AND m.pk NOT IN (
                   SELECT mt2.model_pk FROM model_tags mt2
                   JOIN tags t2 ON t2.id = mt2.tag_id WHERE t2.name = 'ignore')",
            [tag_id],
            |r| r.get(0),
        )
        .map_err(db)
    }

    pub fn changelog(&self, limit: usize) -> Result<Vec<ChangeEntry>, String> {
        self.changelog_page(limit, None)
    }

    pub fn changelog_page(
        &self,
        limit: usize,
        before_id: Option<i64>,
    ) -> Result<Vec<ChangeEntry>, String> {
        let conn = self.lock();
        let mut out = Vec::new();
        if let Some(cursor) = before_id {
            let mut stmt = conn
                .prepare(
                    "SELECT id, gateway_id, model_id, change, at, ack FROM changelog
                     WHERE id < ?1
                     ORDER BY id DESC LIMIT ?2",
                )
                .map_err(db)?;
            let rows = stmt
                .query_map(rusqlite::params![cursor, limit as i64], |r| {
                    Ok(ChangeEntry {
                        id: r.get(0)?,
                        gateway_id: r.get(1)?,
                        model_id: r.get(2)?,
                        change: r.get(3)?,
                        at: r.get(4)?,
                        ack: r.get::<_, i64>(5)? != 0,
                    })
                })
                .map_err(db)?;
            for row in rows.flatten() {
                out.push(row);
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT id, gateway_id, model_id, change, at, ack FROM changelog
                     ORDER BY at DESC, id DESC LIMIT ?1",
                )
                .map_err(db)?;
            let rows = stmt
                .query_map([limit as i64], |r| {
                    Ok(ChangeEntry {
                        id: r.get(0)?,
                        gateway_id: r.get(1)?,
                        model_id: r.get(2)?,
                        change: r.get(3)?,
                        at: r.get(4)?,
                        ack: r.get::<_, i64>(5)? != 0,
                    })
                })
                .map_err(db)?;
            for row in rows.flatten() {
                out.push(row);
            }
        }
        Ok(out)
    }

    pub fn unacked_count(&self) -> Result<i64, String> {
        let conn = self.lock();
        conn.query_row("SELECT COUNT(*) FROM changelog WHERE ack = 0", [], |r| r.get(0))
            .map_err(db)
    }

    pub fn ack_all(&self) -> Result<(), String> {
        let conn = self.lock();
        conn.execute("UPDATE changelog SET ack = 1 WHERE ack = 0", []).map_err(db)?;
        Ok(())
    }

    pub fn ack_entries(&self, ids: &[i64]) -> Result<(), String> {
        if ids.is_empty() {
            return Ok(());
        }
        let mut conn = self.lock();
        let tx = conn.transaction().map_err(db)?;
        {
            let mut stmt = tx
                .prepare("UPDATE changelog SET ack = 1 WHERE id = ?1")
                .map_err(db)?;
            for &id in ids {
                stmt.execute([id]).map_err(db)?;
            }
        }
        tx.commit().map_err(db)?;
        Ok(())
    }

    pub fn gateway_status(&self, gateway_id: &str) -> GatewayStatus {
        let conn = self.lock();
        conn.query_row(
            "SELECT last_success_at, last_error_at, last_error FROM gateway_status WHERE gateway_id = ?1",
            [gateway_id],
            |r| {
                Ok(GatewayStatus {
                    last_success_at: r.get(0)?,
                    last_error_at: r.get(1)?,
                    last_error: r.get(2)?,
                })
            },
        )
        .unwrap_or_default()
    }

    pub fn set_gateway_ok(&self, gateway_id: &str, now: i64) {
        let conn = self.lock();
        let _ = conn.execute(
            "INSERT INTO gateway_status (gateway_id, last_success_at) VALUES (?1, ?2)
             ON CONFLICT(gateway_id) DO UPDATE SET last_success_at = ?2",
            rusqlite::params![gateway_id, now],
        );
    }

    pub fn set_gateway_error(&self, gateway_id: &str, err: &str, now: i64) {
        let conn = self.lock();
        let _ = conn.execute(
            "INSERT INTO gateway_status (gateway_id, last_error_at, last_error) VALUES (?1, ?2, ?3)
             ON CONFLICT(gateway_id) DO UPDATE SET last_error_at = ?2, last_error = ?3",
            rusqlite::params![gateway_id, now, err],
        );
    }

    pub fn delete_gateway_data(&self, gateway_id: &str) -> Result<(), String> {
        let conn = self.lock();
        conn.execute_batch(&format!(
            "BEGIN;
             DELETE FROM model_tags WHERE model_pk IN (SELECT pk FROM models WHERE gateway_id = '{gid}');
             DELETE FROM models WHERE gateway_id = '{gid}';
             DELETE FROM gateway_tags WHERE gateway_id = '{gid}';
             DELETE FROM gateway_status WHERE gateway_id = '{gid}';
             DELETE FROM changelog WHERE gateway_id = '{gid}';
             COMMIT;",
            gid = gateway_id.replace('\'', "''"),
        ))
        .map_err(db)?;
        Ok(())
    }

    pub fn gateway_model_counts(&self) -> Result<HashMap<String, i64>, String> {
        let conn = self.lock();
        let mut stmt = conn
            .prepare(
                "SELECT m.gateway_id, COUNT(*) FROM models m WHERE m.removed_at IS NULL
                   AND m.pk NOT IN (
                       SELECT mt.model_pk FROM model_tags mt
                       JOIN tags t ON t.id = mt.tag_id WHERE t.name = 'ignore')
                 GROUP BY m.gateway_id",
            )
            .map_err(db)?;
        let mut out = HashMap::new();
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
            .map_err(db)?;
        for row in rows {
            let (gid, n) = row.map_err(db)?;
            out.insert(gid, n);
        }
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn import_diff_and_tags() {
        let dir = tempdir().unwrap();
        let cache = Cache::open(&dir.path().join("cache.sqlite")).unwrap();

        // First fetch = import (no changelog entries)
        let first = cache
            .apply_fetch(
                "gw1",
                &[
                    ModelItem { id: "gpt-4o".into(), owner: Some("openai".into()), ..Default::default() },
                    ModelItem { id: "claude-3.5".into(), owner: Some("anthropic".into()), ..Default::default() },
                ],
                1000,
            )
            .unwrap();
        assert!(first.imported);
        assert_eq!(first.total, 2);
        assert_eq!(cache.unacked_count().unwrap(), 0);

        // Second fetch: 1 added, 1 removed
        let second = cache
            .apply_fetch(
                "gw1",
                &[
                    ModelItem { id: "gpt-4o".into(), owner: Some("openai".into()), ..Default::default() },
                    ModelItem { id: "llama-3.3".into(), owner: Some("meta".into()), ..Default::default() },
                ],
                2000,
            )
            .unwrap();
        assert!(!second.imported);
        assert_eq!(second.added, vec!["llama-3.3"]);
        assert_eq!(second.removed, vec!["claude-3.5"]);
        assert_eq!(cache.unacked_count().unwrap(), 2);

        cache.ack_all().unwrap();
        assert_eq!(cache.unacked_count().unwrap(), 0);

        // Tags CRUD
        let tid = cache.create_tag("Reasoning").unwrap();
        assert!(cache.create_tag("reasoning").is_err());
        cache.rename_tag(tid, "Coding").unwrap();
        cache.delete_tag(tid).unwrap();
    }
}
