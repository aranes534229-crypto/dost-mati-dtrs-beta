import { MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

interface Props {
  title: string;
  /** Formatted date shown under the message. */
  date?: string;
  variant?: "neutral" | "danger";
  children: ReactNode;
}

const VARIANT = {
  neutral: {
    card: "border-gray-100 bg-white",
    icon: "text-gray-400",
  },
  danger: {
    card: "border-error-200 bg-white",
    icon: "text-error-600",
  },
} as const;

/** A message from the office (remarks or invalidation reason). */
export default function NoteCard({ title, date, variant = "neutral", children }: Props) {
  const styles = VARIANT[variant];

  return (
    <section className={`rounded-2xl border p-4 shadow-theme-xs sm:p-5 ${styles.card}`}>
      <h2 className="flex items-center gap-2 text-theme-sm font-semibold text-gray-800">
        <MessageSquare className={`h-4 w-4 ${styles.icon}`} aria-hidden="true" />
        {title}
      </h2>
      <div className="mt-2 whitespace-pre-line break-words text-theme-sm text-gray-600">
        {children}
      </div>
      {date && <p className="mt-2 text-theme-xs text-gray-400">{date}</p>}
    </section>
  );
}
