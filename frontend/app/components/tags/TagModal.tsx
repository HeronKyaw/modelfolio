import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function TagModal() {
  const { open, editing } = useUiStore((s) => s.tagModal);
  const closeTagModal = useUiStore((s) => s.closeTagModal);

  const createTagAction = useCatalogStore((s) => s.createTagAction);
  const renameTagAction = useCatalogStore((s) => s.renameTagAction);

  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setError(null);
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        await renameTagAction(editing.id, name);
      } else {
        await createTagAction(name);
      }
      closeTagModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && closeTagModal()}
      title={editing ? "Rename tag" : "New tag"}
      className="max-w-sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="space-y-3 px-5 py-4 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[var(--text-primary)]">
              Tag name
            </label>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. reasoning"
              className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          {error && (
            <div className="rounded-lg border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
              {error}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-5 py-3">
          <Button variant="ghost" onClick={closeTagModal}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={saving}>
            {editing ? "Save" : "Create"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
