//! Case-insensitive glob / substring matcher for local watchlist rules.
//!
//! If a pattern contains `*`, it matches as a wildcard glob against the full model ID
//! (e.g. `claude*`, `*:free`, `*llama-4*`). Otherwise it performs a case-insensitive
//! substring match (e.g. `deepseek` matches `deepseek/deepseek-r1`).

pub fn matches_pattern(pattern: &str, model_id: &str) -> bool {
    let p = pattern.trim().to_ascii_lowercase();
    if p.is_empty() {
        return false;
    }
    let s = model_id.to_ascii_lowercase();
    if !p.contains('*') {
        return s.contains(&p);
    }
    glob_match(p.as_bytes(), s.as_bytes())
}

fn glob_match(pat: &[u8], text: &[u8]) -> bool {
    let (mut pi, mut ti) = (0usize, 0usize);
    let mut star_idx: Option<usize> = None;
    let mut match_idx = 0usize;

    while ti < text.len() {
        if pi < pat.len() && pat[pi] == text[ti] {
            pi += 1;
            ti += 1;
        } else if pi < pat.len() && pat[pi] == b'*' {
            star_idx = Some(pi);
            match_idx = ti;
            pi += 1;
        } else if let Some(si) = star_idx {
            pi = si + 1;
            match_idx += 1;
            ti = match_idx;
        } else {
            return false;
        }
    }

    while pi < pat.len() && pat[pi] == b'*' {
        pi += 1;
    }
    pi == pat.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn substring_matching() {
        assert!(matches_pattern("deepseek", "deepseek/deepseek-r1"));
        assert!(matches_pattern("CLAUDE", "anthropic/claude-4-sonnet"));
        assert!(!matches_pattern("gemini", "openai/gpt-4o"));
    }

    #[test]
    fn wildcard_glob_matching() {
        assert!(matches_pattern("claude*", "claude-3.5-sonnet"));
        assert!(!matches_pattern("claude*", "anthropic/claude-3.5-sonnet"));
        assert!(matches_pattern("*claude*", "anthropic/claude-3.5-sonnet"));
        assert!(matches_pattern("*:free", "meta-llama/llama-3.3-70b:free"));
        assert!(!matches_pattern("*:free", "meta-llama/llama-3.3-70b"));
    }

    #[test]
    fn empty_pattern_never_matches() {
        assert!(!matches_pattern("", "gpt-4o"));
        assert!(!matches_pattern("   ", "gpt-4o"));
    }
}
