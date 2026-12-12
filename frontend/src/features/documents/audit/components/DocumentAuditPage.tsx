import ComponentCard from "../../../../components/common/ComponentCard";
import PageBreadcrumb from "../../../../components/common/PageBreadCrumb";
import PageMeta from "../../../../components/common/PageMeta";
import DocumentAuditTable from "./DocumentAuditTable";

export default function DocumentAuditsPage() {
  return (
    <>
      <PageMeta
        title="Document Audits | Document Tracking System"
        description="Review who created, archived, or deleted documents, and when."
      />
      <PageBreadcrumb pageTitle="Document Audits" />
      <div className="space-y-6">
        <ComponentCard>
          <DocumentAuditTable />
        </ComponentCard>
      </div>
    </>
  );
}
