import { AlertCircle } from "lucide-react";

interface OutgoingDetailsErrorStateProps {
  onRetry: () => void;
}

export default function OutgoingDetailsErrorState({
  onRetry,
}: OutgoingDetailsErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white px-6 py-12 text-center dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <AlertCircle className="h-8 w-8 text-error-500" aria-hidden="true" />
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          Couldn&apos;t load this document
        </h2>
        <p className="text-theme-sm text-gray-500 dark:text-gray-400">
          It may have been removed, or the connection failed. Try again.
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-primary px-4 py-2.5 text-theme-sm font-medium text-white transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
      >
        Try again
      </button>
    </div>
  );
}
