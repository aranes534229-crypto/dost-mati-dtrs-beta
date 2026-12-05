import { type KeyboardEvent, useRef } from "react";
import { panelDomId, tabDomId } from "../../detials-page/constant";
import {
  DIVISION_DETAIL_TABS,
  type DivisionDetailTabId,
} from "../hooks/use-division-incoming-document-details-page";

interface DivisionDetailsTabsProps {
  activeTab: DivisionDetailTabId;
  onChange: (tab: DivisionDetailTabId) => void;
}

/**
 * Tabs that sit at the far right of the tab bar, apart from the document's
 * working tabs. They keep their place in DIVISION_DETAIL_TABS (last), so the
 * visual order, the DOM order and the arrow-key order all stay the same.
 */
const PUSHED_RIGHT: ReadonlySet<DivisionDetailTabId> = new Set([
  "status-history",
  "activity",
]);

// Only the first pushed tab gets `ml-auto`. Putting it on every pushed tab
// would split the free space between them instead of grouping them at the right.
const FIRST_PUSHED_INDEX = DIVISION_DETAIL_TABS.findIndex((tab) =>
  PUSHED_RIGHT.has(tab.id),
);

export default function DivisionDetailsTabs({
  activeTab,
  onChange,
}: DivisionDetailsTabsProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move focus between tabs; Enter/Space (native button) activates.
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = DIVISION_DETAIL_TABS.length - 1;
    let next: number;

    if (e.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;

    e.preventDefault();
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="border-b border-gray-200 dark:border-white/8">
      <div
        role="tablist"
        aria-label="Document sections"
        className="-mb-px flex gap-1 overflow-x-auto pb-px [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {DIVISION_DETAIL_TABS.map((tab, index) => {
          const active = tab.id === activeTab;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabDomId(tab.id)}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelDomId(tab.id)}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-1.5 text-theme-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-secondary/40 ${
                index === FIRST_PUSHED_INDEX ? "ml-auto" : ""
              } ${
                active
                  ? "border-primary text-primary dark:border-secondary dark:text-secondary"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
