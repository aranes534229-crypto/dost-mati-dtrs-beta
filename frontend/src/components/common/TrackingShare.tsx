import { Download, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";

const secondaryBtn =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-theme-sm rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-secondary/40 transition disabled:opacity-50 disabled:cursor-not-allowed dark:border-white/8 dark:bg-white/3 dark:text-gray-200";

interface CopyButtonProps {
  text: string;
  onCopied?: () => void;
  /** Clipboard unavailable (e.g. insecure context). */
  onError?: () => void;
}

export function CopyButton({ text, onCopied, onError }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied?.();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onError?.();
    }
  };

  return (
    <button type="button" className={`${secondaryBtn} shrink-0`} onClick={copy}>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Renders the QR's <svg> to a high-res PNG (white background + quiet zone) and downloads it. */
function QrDownloadButton({
  containerRef,
  filename,
  onDownloaded,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  onDownloaded?: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const download = () => {
    const source = containerRef.current?.querySelector("svg");
    if (!source || busy) return;

    setBusy(true);

    const QR_SIZE = 1024;
    const PADDING = 64; // quiet zone so scanners still read the saved image

    const svg = source.cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", String(QR_SIZE));
    svg.setAttribute("height", String(QR_SIZE));

    const svgUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );

    const done = () => {
      URL.revokeObjectURL(svgUrl);
      setBusy(false);
    };

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = QR_SIZE + PADDING * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        done();
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false; // keep QR modules crisp
      ctx.drawImage(img, PADDING, PADDING, QR_SIZE, QR_SIZE);

      canvas.toBlob((blob) => {
        if (blob) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          onDownloaded?.();
        }
        done();
      }, "image/png");
    };
    img.onerror = done;
    img.src = svgUrl;
  };

  return (
    <button type="button" className={secondaryBtn} onClick={download} disabled={busy}>
      <Download className="h-4 w-4" aria-hidden="true" />
      {busy ? "Preparing..." : "Download QR"}
    </button>
  );
}

interface Props {
  /** Full public tracking link. */
  url: string;
  /** PNG file name for Download QR. */
  filename: string;
  /** Called once the link leaves the screen: copied, QR downloaded, or shared. */
  onShared?: () => void;
  /** Heading text. */
  title?: string;
  /** Helper text under the heading. */
  description?: string;
  qrSize?: number;
  className?: string;
}

/**
 * Reusable client tracking share block: QR, visible link, Copy, Download QR,
 * and the native Share sheet where the browser supports it.
 */
export default function TrackingShare({
  url,
  filename,
  onShared,
  title = "Client tracking link",
  description = "Give this QR code or link to the client so they can follow the status of their document. It can't be shown again after you leave this page, so copy or download it now.",
  qrSize = 160,
  className = "",
}: Props) {
  const qrRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Web Share is optional (not Baseline, HTTPS only); hide the button when absent.
  const canNativeShare =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    (typeof navigator.canShare !== "function" || navigator.canShare({ url }));

  const share = async () => {
    try {
      await navigator.share({
        title: "Track your document",
        text: "Use this link to follow the status of your document.",
        url,
      });
      onShared?.();
    } catch {
      /* User dismissed the share sheet (AbortError) or sharing failed: nothing to do. */
    }
  };

  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-white/8 dark:bg-white/3 ${className}`}
    >
      <div className="text-center">
        <p className="text-theme-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {title}
        </p>
        <p className="mt-0.5 text-theme-xs text-gray-500 dark:text-gray-400">
          {description}
        </p>
      </div>

      {/* Always white: QR codes need a light background to scan in dark mode. */}
      <div ref={qrRef} className="rounded-xl border border-gray-200 bg-white p-3">
        <QRCodeSVG
          value={url}
          size={qrSize}
          level="M"
          role="img"
          aria-label="QR code for the client document tracking link"
        />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <QrDownloadButton
          containerRef={qrRef}
          filename={filename}
          onDownloaded={onShared}
        />
        {canNativeShare && (
          <button type="button" className={secondaryBtn} onClick={share}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </button>
        )}
      </div>

      {/* The QR is never the only way in: the link is always visible and copyable. */}
      <div className="flex w-full items-center gap-2">
        <input
          ref={inputRef}
          readOnly
          value={url}
          aria-label="Client tracking link"
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 truncate rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-theme-xs text-gray-500 dark:border-white/8 dark:bg-white/3 dark:text-gray-400"
        />
        <CopyButton
          text={url}
          onCopied={onShared}
          onError={() => inputRef.current?.select()}
        />
      </div>
    </div>
  );
}
