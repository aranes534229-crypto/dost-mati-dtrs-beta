import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Display labels for every column either direction can report. */
const COLUMN_LABEL: Record<string, string> = {
  subject: "Subject",
  document_from: "Sender",
  to: "Recipient",
};

/** Minimal shape both incoming and outgoing conflicts satisfy. */
export interface ConflictLike {
  id: string;
  code: string | null;
  columns: readonly string[];
}

/** How many records share the given column; drives the "Matches N existing records" notes. */
export function countMatches(conflicts: readonly ConflictLike[], column: string): number {
  return conflicts.filter((c) => c.columns.includes(column)).length;
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard unavailable: the code is still selectable. */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Tracking code copied" : `Copy tracking code ${code}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-warning-200 bg-white px-2 py-1 text-theme-xs font-medium text-warning-700 transition hover:bg-warning-50 dark:border-warning-500/30 dark:bg-transparent dark:text-warning-400 dark:hover:bg-warning-500/10"
    >
      {copied ? (
        <Check className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

interface Props {
  conflicts: readonly ConflictLike[];
}

/** Lists the existing records (by tracking code) that clash with the new document. */
export default function ConflictList({ conflicts }: Props) {
  if (conflicts.length === 0) return null;

  return (
    <ul
      className="mt-2 max-h-48 space-y-2 overflow-y-auto"
      aria-label="Conflicting records"
    >
      {conflicts.map((conflict) => (
        <li
          key={conflict.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-warning-200 bg-white px-3 py-2 dark:border-warning-500/30 dark:bg-white/3"
        >
          <div className="min-w-0">
            <p className="text-theme-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Tracking code
            </p>
            {conflict.code ? (
              <p className="select-all break-all font-mono text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                {conflict.code}
              </p>
            ) : (
              <p className="text-theme-sm italic text-gray-500 dark:text-gray-400">
                No code assigned
              </p>
            )}
            {conflict.columns.length > 0 && (
              <p className="mt-0.5 text-theme-xs text-warning-700 dark:text-warning-400">
                Same {conflict.columns.map((c) => COLUMN_LABEL[c] ?? c).join(" and ")}
              </p>
            )}
          </div>
          {conflict.code && <CopyCodeButton code={conflict.code} />}
        </li>
      ))}
    </ul>
  );
}
