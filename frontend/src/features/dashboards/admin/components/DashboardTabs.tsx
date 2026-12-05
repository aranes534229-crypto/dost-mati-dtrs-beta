// components/common/DashboardTabs.tsx
// Moved from components/division/DivisionTabs.tsx so Admin and Division share it.
import { useRef } from "react";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface DashboardTabsProps<T extends string> {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  /** Prefix used to link each tab to its panel (aria-controls) */
  idPrefix?: string;
  /** Where the tabs sit along the bar */
  align?: "start" | "end";
  /** Content on the left of the bar (e.g. a greeting). Tabs move to the right. */
  leading?: React.ReactNode;
  /** Page-level actions beside the tabs (e.g. Quick Actions). One primary + a few secondary at most. */
  trailing?: React.ReactNode;
  className?: string;
}

export default function DashboardTabs<T extends string>({
  tabs,
  active,
  onChange,
  idPrefix = "tab",
  align = "start",
  leading,
  trailing,
  className = "",
}: DashboardTabsProps<T>) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Arrow keys / Home / End move between tabs (WAI-ARIA tabs pattern)
  function handleKeyDown(e: React.KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;

    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[tabs[next].id]?.focus();
  }

  const tablist = (
    <div
      role="tablist"
      className="-mb-px flex max-w-full gap-1 overflow-x-auto custom-scrollbar"
    >
      {tabs.map((t, i) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            role="tab"
            id={`${idPrefix}-${t.id}`}
            aria-selected={isActive}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-theme-sm font-medium transition-colors ${
              isActive
                ? "border-primary text-primary dark:border-secondary dark:text-secondary"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-gray-700 dark:hover:text-gray-300"
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={`rounded-full px-2 py-0.5 text-theme-xs font-semibold ${
                  isActive
                    ? "bg-primary/10 text-primary dark:bg-secondary/15 dark:text-secondary"
                    : "bg-gray-100 text-gray-500 dark:bg-white/[0.05] dark:text-gray-400"
                }`}
              >
                {t.count.toLocaleString()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={`flex border-b border-gray-200 dark:border-gray-800 ${
        leading
          ? "flex-col gap-x-4 sm:flex-row sm:items-end sm:justify-between"
          : align === "end"
            ? "justify-end"
            : ""
      } ${className}`}
    >
      {leading && <div className="min-w-0 shrink-0 py-2 sm:py-3">{leading}</div>}

      {trailing ? (
        // flex-col-reverse keeps the tablist at the bottom edge (so the active
        // underline sits on the bar's border) with actions stacked above it
        // until there's room to put them side by side.
        <div className="flex min-w-0 max-w-full flex-col-reverse gap-2 lg:flex-row lg:items-end lg:gap-4">
          {tablist}
          <div className="flex flex-shrink-0 flex-wrap items-center gap-2 pt-2 sm:justify-end lg:pb-2 lg:pt-0">
            {trailing}
          </div>
        </div>
      ) : (
        tablist
      )}
    </div>
  );
}
