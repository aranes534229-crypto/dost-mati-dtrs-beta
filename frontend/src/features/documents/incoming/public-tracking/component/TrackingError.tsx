import { Clock, type LucideIcon, RefreshCw, SearchX, WifiOff } from "lucide-react";
import type { TrackingErrorKind } from "../hooks/use-tracking-page";

interface Props {
  kind: TrackingErrorKind;
  /** Message from the backend NotFoundException, when there is one. */
  message?: string | null;
  onRetry: () => void;
}

interface ErrorCopy {
  icon: LucideIcon;
  title: string;
  description: string;
  hint?: string;
  canRetry: boolean;
}

function getCopy(kind: TrackingErrorKind, message?: string | null): ErrorCopy {
  switch (kind) {
    case "invalid-link":
      return {
        icon: SearchX,
        title: "This tracking link isn't valid",
        description:
          message ??
          "The link may be incomplete or no longer active. Please contact the Provincial Engineering Office.",
        hint: "Make sure you copied the whole link, or scan the QR code again.",
        canRetry: false,
      };
    case "rate-limited":
      return {
        icon: Clock,
        title: "Please wait a moment",
        description:
          "This page was checked too many times in a short while. Wait a minute, then try again.",
        canRetry: true,
      };
    case "unavailable":
      return {
        icon: WifiOff,
        title: "We couldn't load the status",
        description: "Please check your internet connection and try again.",
        canRetry: true,
      };
  }
}

export default function TrackingError({ kind, message, onRetry }: Props) {
  const { icon: Icon, title, description, hint, canRetry } = getCopy(kind, message);

  return (
    <div className="mx-auto w-full max-w-xl">
      <div
        role="alert"
        className="flex flex-col items-center rounded-2xl border border-gray-100 bg-white px-6 py-10 text-center shadow-theme-xs"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>

        <h1 className="mt-4 text-theme-xl font-semibold text-gray-800">{title}</h1>
        <p className="mt-1.5 max-w-sm text-theme-sm text-gray-500">{description}</p>
        {hint && <p className="mt-2 max-w-sm text-theme-xs text-gray-400">{hint}</p>}

        {canRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-theme-sm font-medium text-white transition-colors hover:bg-primary/90"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
