import { Check, Copy, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface Props {
  /** Shown as the heading when present (incoming documents). */
  subject?: string;
  fileName: string;
  /** Tracking code. Only exists once the document is approved. */
  code?: string | null;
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
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-theme-xs font-medium text-gray-600 transition-colors hover:border-secondary/40 hover:text-secondary"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export default function DocumentCard({ subject, fileName, code }: Props) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-theme-xs sm:p-5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
        {subject ? "Subject" : "Document"}
      </p>
      <h2 className="mt-0.5 break-words text-theme-md font-semibold text-gray-800">
        {subject ?? fileName}
      </h2>

      {subject && (
        <p className="mt-1 flex items-center gap-1.5 text-theme-xs text-gray-500">
          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="break-all">{fileName}</span>
        </p>
      )}

      {code && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              Document code
            </p>
            <p className="select-all break-all font-mono text-theme-sm font-semibold text-gray-800">
              {code}
            </p>
          </div>
          <CopyCodeButton code={code} />
        </div>
      )}
    </section>
  );
}
