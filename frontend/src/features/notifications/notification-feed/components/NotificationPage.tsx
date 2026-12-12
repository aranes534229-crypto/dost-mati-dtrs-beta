import ComponentCard from "../../../../components/common/ComponentCard";
import PageBreadcrumb from "../../../../components/common/PageBreadCrumb";
import PageMeta from "../../../../components/common/PageMeta";
import NotificationFeed from "./NotificationFeed";

export default function NotificationPage() {
  return (
    <>
      <PageMeta
        title="Notifications | Document Tracking System"
        description="Document activity, assignments and account updates addressed to you."
      />
      <PageBreadcrumb pageTitle="Notifications" variant="single" />
      <div className="space-y-6">
        <ComponentCard>
          <NotificationFeed />
        </ComponentCard>
      </div>
    </>
  );
}
