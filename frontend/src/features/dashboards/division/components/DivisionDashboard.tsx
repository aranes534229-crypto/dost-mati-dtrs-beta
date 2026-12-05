import { useState } from "react";
import PageMeta from "../../../../components/common/PageMeta";
import { useUser } from "../../../../context/currentUser/use-user";
import DivisionDocumentFlow from "./DivisionDocumentFlow";
import DivisionRecentDocuments from "./DivisionRecentDocuments";
import DivisionStats from "./DivisionStats";
import DivisionStatusBreakdown from "./DivisionStatusBreakDown";
import DashboardTabs, { type TabItem } from "./DivisionTabs";

type DashboardTab = "overview" | "documents" | "activity";

function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

// Short description under the greeting — changes with the active tab
const TAB_DESCRIPTIONS: Record<DashboardTab, string> = {
  overview: "Here's a summary of the documents routed to your division.",
  documents: "Browse every document assigned to your division, filtered by status.",
  activity: "Here's how many documents your division received and completed this week.",
};

const tabs: TabItem<DashboardTab>[] = [
  { id: "overview", label: "Overview" },
  { id: "documents", label: "Documents" },
  { id: "activity", label: "Activity" },
];

export default function DivisionDashboard() {
  const { currentUser } = useUser();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  return (
    <>
      <PageMeta
        title="Division Dashboard | Document Tracking System"
        description="Division overview — assigned documents, pending, on-going and completed work, and recently received documents."
      />

      <DashboardTabs
        idPrefix="division"
        tabs={tabs}
        active={activeTab}
        onChange={setActiveTab}
        leading={
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {getGreeting()}
              {currentUser ? `, ${currentUser.full_name}` : ""}
            </h2>
            <p className="text-theme-sm text-gray-500 dark:text-gray-400">
              {TAB_DESCRIPTIONS[activeTab]}
            </p>
          </div>
        }
        className="mb-4 md:mb-6"
      />

      {/* ── Overview: the at-a-glance numbers ── */}
      {activeTab === "overview" && (
        <div
          role="tabpanel"
          id="division-panel-overview"
          aria-labelledby="division-overview"
          className="grid grid-cols-12 gap-4 md:gap-6"
        >
          <div className="col-span-12 xl:col-span-8">
            <DivisionStats />
          </div>
          <div className="col-span-12 xl:col-span-4">
            <DivisionStatusBreakdown />
          </div>
        </div>
      )}

      {/* ── Documents: the working queue, filtered by status ── */}
      {activeTab === "documents" && (
        <div
          role="tabpanel"
          id="division-panel-documents"
          aria-labelledby="division-documents"
        >
          <DivisionRecentDocuments />
        </div>
      )}

      {/* ── Activity: received vs. completed over the week ── */}
      {activeTab === "activity" && (
        <div
          role="tabpanel"
          id="division-panel-activity"
          aria-labelledby="division-activity"
        >
          <DivisionDocumentFlow />
        </div>
      )}
    </>
  );
}
