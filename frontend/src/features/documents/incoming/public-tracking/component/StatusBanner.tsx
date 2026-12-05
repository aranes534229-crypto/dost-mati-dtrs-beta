import type { StatusInfo, Tone } from "../constant";

const TONE_STYLES: Record<Tone, { card: string; icon: string; label: string }> = {
  info: {
    card: "border-secondary/20 bg-secondary/5",
    icon: "bg-secondary/10 text-secondary",
    label: "text-secondary",
  },
  warning: {
    card: "border-warning-200 bg-warning-50",
    icon: "bg-warning-100 text-warning-700",
    label: "text-warning-700",
  },
  success: {
    card: "border-success-200 bg-success-50",
    icon: "bg-success-100 text-success-700",
    label: "text-success-700",
  },
  danger: {
    card: "border-error-200 bg-error-50",
    icon: "bg-error-100 text-error-700",
    label: "text-error-700",
  },
};

/** The first thing the client sees: current status in plain words. */
export default function StatusBanner({ info }: { info: StatusInfo }) {
  const styles = TONE_STYLES[info.tone];
  const Icon = info.icon;

  return (
    <section
      aria-live="polite"
      className={`flex items-start gap-3 rounded-2xl border p-4 sm:p-5 ${styles.card}`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${styles.icon}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p
          className={`text-[11px] font-semibold uppercase tracking-wide ${styles.label}`}
        >
          {info.label}
        </p>
        <h1 className="mt-0.5 text-theme-xl font-semibold text-gray-800">{info.title}</h1>
        <p className="mt-1 text-theme-sm text-gray-600">{info.description}</p>
      </div>
    </section>
  );
}
