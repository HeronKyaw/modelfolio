import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "info" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}

type Listener = (items: ToastItem[]) => void;

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const fn of listeners) fn([...items]);
}

function push(kind: ToastKind, title: string, description?: string) {
  const id = nextId++;
  items = [...items.slice(-3), { id, kind, title, description }];
  emit();
  window.setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, 4500);
}

export const toast = {
  success: (title: string, description?: string) => push("success", title, description),
  info: (title: string, description?: string) => push("info", title, description),
  error: (title: string, description?: string) => push("error", title, description),
};

export function ToastViewport() {
  const [list, setList] = React.useState<ToastItem[]>(items);

  React.useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  if (list.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-9 z-50 flex w-80 flex-col gap-2"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-xl",
            t.kind === "error"
              ? "border-[var(--status-error)]/40"
              : t.kind === "success"
                ? "border-[var(--status-ok)]/35"
                : "border-[var(--border-strong)]",
          )}
        >
          {t.kind === "success" && (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-ok)]" />
          )}
          {t.kind === "info" && (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          )}
          {t.kind === "error" && (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-error)]" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[var(--text-primary)]">
              {t.title}
            </div>
            {t.description && (
              <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                {t.description}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              items = items.filter((x) => x.id !== t.id);
              emit();
            }}
            aria-label="Dismiss notification"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
