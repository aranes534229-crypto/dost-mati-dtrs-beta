import { useState } from "react";
import AdminMetrics from "../../../../components/admin/AdminMetrix";
import RecentActivity from "../../../../components/admin/RecentActivity";
import PageMeta from "../../../../components/common/PageMeta";
import { useUser } from "../../../../context/currentUser/use-user";
import { StatusOverviewCard } from "./AnalyticsSection";
import DashboardTabs, { type TabItem } from "./DashboardTabs";

type DashboardTab = "overview" | "activity";

function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

// Short description under the greeting — changes with the active tab
const TAB_DESCRIPTIONS: Record<DashboardTab, string> = {
  overview: "Here's a system-wide summary of document status, flow and the upload queue.",
  activity: "Latest uploads and routing across the office.",
};

// Overview is the default tab and holds the critical numbers; Activity is a
// growing log, so it sits behind its own tab.
const tabs: TabItem<DashboardTab>[] = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
];

export default function AdminDashboard() {
  const { currentUser } = useUser();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  return (
    <>
      <PageMeta
        title="Admin Dashboard | Document Tracking System"
        description="Monitor system-wide document flow, validation queue, and division workload across the Provincial Engineer's Office."
      />

      {/* Fills the parent route container's height. Only the tab panel scrolls,
          so the tab bar stays pinned. Spacing matches the Super Admin dashboard
          (mb-2 md:mb-3 under the tabs, gap-2 md:gap-3 between blocks). */}
      <div className="flex h-full flex-col overflow-hidden">
        <DashboardTabs
          idPrefix="admin"
          tabs={tabs}
          active={activeTab}
          onChange={setActiveTab}
          className="mb-2 flex-shrink-0 md:mb-3"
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
        />

        <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
          {/* Overview: the at-a-glance numbers */}
          {activeTab === "overview" && (
            <div
              role="tabpanel"
              id="admin-panel-overview"
              aria-labelledby="admin-overview"
              className="space-y-2 md:space-y-3"
            >
              <AdminMetrics />
              <StatusOverviewCard />
            </div>
          )}

          {/* Activity: recent uploads and routing */}
          {activeTab === "activity" && (
            <div
              role="tabpanel"
              id="admin-panel-activity"
              aria-labelledby="admin-activity"
            >
              <RecentActivity />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
