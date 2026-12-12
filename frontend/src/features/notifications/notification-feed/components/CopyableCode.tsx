import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * navigator.clipboard only exists on secure origins (https / localhost).
 * Internal office deployments are often plain http, so fall back to execCommand.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

type CopyState = "idle" | "copied" | "failed";

export default function CopyableCode({
  code,
  label = "tracking code",
}: {
  code: string;
  label?: string;
}) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function handleCopy() {
    const ok = await copyText(code);
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  }

  return (
    <span className="inline-flex items-center gap-1">
      <code
        title="Tracking code"
        className="select-all font-mono text-theme-xs text-gray-700 dark:text-gray-300"
      >
        {code}
      </code>

      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${label} ${code}`}
        title="Copy"
        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-colors hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 dark:text-gray-500 dark:hover:text-blue-300"
      >
        {state === "copied" ? (
          <Check
            className="h-3.5 w-3.5 text-success-600 dark:text-success-400"
            aria-hidden="true"
          />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {/* Announced to screen readers; visible text only while there is a result. */}
      <span
        role="status"
        aria-live="polite"
        className={
          state === "idle"
            ? "sr-only"
            : state === "copied"
              ? "text-theme-xs text-success-600 dark:text-success-400"
              : "text-theme-xs text-danger"
        }
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : ""}
      </span>
    </span>
  );
}
