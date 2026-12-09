import type { ReactNode } from "react";

interface OutgoingDetailsCardProps {
  eyebrow?: string;
  title: string;
  /** Optional slot for card-level actions. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

export default function OutgoingDetailsCard({
  eyebrow,
  title,
  action,
  className = "",
  children,
}: OutgoingDetailsCardProps) {
  return (
    <section
      className={`rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6 ${className}`}
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          {eyebrow && (
            <p className="text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {eyebrow}
            </p>
          )}
          <h2
            className={`${eyebrow ? "mt-1 " : ""}text-base font-semibold text-gray-800 dark:text-white/90`}
          >
            {title}
          </h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
