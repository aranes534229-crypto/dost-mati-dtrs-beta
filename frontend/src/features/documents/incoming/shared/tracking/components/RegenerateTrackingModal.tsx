import { AlertTriangle, Loader2 } from "lucide-react";
import { useId } from "react";
import TrackingShare from "../../../../../../components/common/TrackingShare";
import Modal from "../../../../../../components/Modal";

const primaryBtn =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-theme-sm font-medium text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-primary";
const secondaryBtn =
  "px-4 py-2 text-theme-sm rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-secondary/40 transition disabled:opacity-50 disabled:cursor-not-allowed dark:border-white/8 dark:bg-white/3 dark:text-gray-200";

interface RegenerateTrackingModalProps {
  trackingNo: string;
  trackingUrl: string | null;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  onClose: () => void;
}

export default function RegenerateTrackingModal({
  trackingNo,
  trackingUrl,
  isPending,
  isError,
  onRetry,
  onClose,
}: RegenerateTrackingModalProps) {
  const titleId = useId();
  const descId = useId();

  const ready = !isPending && !isError && trackingUrl !== null;
  const qrFilename = `tracking-${trackingNo.replace(/[^\w-]+/g, "_")}.png`;

  const statusText = isPending
    ? "Generating tracking link"
    : isError
      ? "Could not generate the tracking link."
      : ready
        ? "New tracking link generated."
        : "";

  const subtitle = isPending
    ? "Generating a new link..."
    : isError
      ? "Nothing was changed."
      : `For document ${trackingNo}.`;

  return (
    <Modal
      size="md"
      role={isError ? "alertdialog" : "dialog"}
      labelledBy={titleId}
      describedBy={descId}
      onClose={onClose}
      // Closing mid-request would lose the only copy of the new token.
      closeDisabled={isPending}
      header={
        <div>
          <h3
            id={titleId}
            className="text-theme-lg font-semibold text-gray-800 dark:text-white/90"
          >
            Client tracking link
          </h3>
          <p id={descId} className="text-theme-xs text-gray-500 dark:text-gray-400">
            {subtitle}
          </p>
        </div>
      }
      body={
        <div className="space-y-4">
          <div role="status" aria-live="polite" className="sr-only">
            {statusText}
          </div>

          {isPending && (
            <div className="flex flex-col items-center gap-2 py-8 text-theme-sm text-gray-500 dark:text-gray-400">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              Generating...
            </div>
          )}

          {isError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-error-200 bg-error-50 p-3 text-theme-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Could not generate a new tracking link. Please try again.</span>
            </div>
          )}

          {ready && trackingUrl && (
            <TrackingShare
              url={trackingUrl}
              filename={qrFilename}
              description="This replaces the previous QR code and link, which no longer work. It can't be shown again after you close this window, so copy or download it now."
            />
          )}
        </div>
      }
      footer={
        isError ? (
          <>
            <button type="button" className={secondaryBtn} onClick={onClose}>
              Close
            </button>
            <button type="button" className={primaryBtn} onClick={onRetry}>
              Try again
            </button>
          </>
        ) : ready ? (
          <button
            type="button"
            className={primaryBtn}
            onClick={onClose}
            // biome-ignore lint/a11y/noAutofocus: restores focus after the view swap
            autoFocus
          >
            Done
          </button>
        ) : undefined
      }
    />
  );
}
