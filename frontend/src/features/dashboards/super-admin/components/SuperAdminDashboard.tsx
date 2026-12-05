import { useMemo, useState } from "react";
import PageMeta from "../../../../components/common/PageMeta";
import SystemDocumentOverview from "../../../../components/super_admin/SuperAdminDocumentOverview";
import SuperAdminUserStats from "../../../../components/super_admin/SuperAdminUserStats";
import SystemLogsPreview from "../../../../components/super_admin/SystemLogsPreview";
import UserActivityFeed from "../../../../components/super_admin/UserActivityFeed";
import DashboardTabs, { type TabItem } from "../../division/components/DivisionTabs";

type SuperAdminTab = "overview" | "activity" | "logs";

const ID_PREFIX = "sa-tab";

const tabs: TabItem<SuperAdminTab>[] = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "User Activity" },
  { id: "logs", label: "Audit Logs" },
];

function getGreeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function SuperAdminDashboard() {
  const [activeTab, setActiveTab] = useState<SuperAdminTab>("overview");
  const greeting = useMemo(() => getGreeting(new Date().getHours()), []);

  return (
    <>
      <PageMeta
        title="Super Admin Dashboard | Document Tracking System"
        description="Full system visibility — user statistics, document overview, live activity feed, and audit logs."
      />

      <DashboardTabs
        idPrefix={ID_PREFIX}
        tabs={tabs}
        active={activeTab}
        onChange={setActiveTab}
        className="mb-2 md:mb-3"
        leading={
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {greeting}
            </h2>
            <p className="text-theme-sm text-gray-500 dark:text-gray-400">
              Here's what's happening across the system today.
            </p>
          </div>
        }
      />

      <div
        role="tabpanel"
        id={`${ID_PREFIX}-panel-${activeTab}`}
        aria-labelledby={`${ID_PREFIX}-${activeTab}`}
        className="grid grid-cols-12 gap-2 md:gap-3"
      >
        {activeTab === "overview" && (
          <>
            <div className="col-span-12">
              <SuperAdminUserStats />
            </div>
            <div className="col-span-12">
              <SystemDocumentOverview />
            </div>
          </>
        )}

        {activeTab === "activity" && (
          <div className="col-span-12">
            <UserActivityFeed />
          </div>
        )}

        {activeTab === "logs" && (
          <div className="col-span-12">
            <SystemLogsPreview />
          </div>
        )}
      </div>
    </>
  );
}
