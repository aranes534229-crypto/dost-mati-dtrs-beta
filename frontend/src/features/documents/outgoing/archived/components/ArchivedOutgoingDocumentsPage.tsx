import ComponentCard from "../../../../../components/common/ComponentCard";
import PageBreadcrumb from "../../../../../components/common/PageBreadCrumb";
import PageMeta from "../../../../../components/common/PageMeta";
import ArchivedOutgoingDocumentTable from "./ArchivedOutgoingDocumentTable";

export default function ArchivedOutgoingDocumentsPage() {
  return (
    <>
      <PageMeta
        title="Outgoing Archived | Document Tracking System"
        description="Browse archived outgoing documents — search and sort."
      />
      <PageBreadcrumb pageTitle="Outgoing Archived" />
      <div className="space-y-6">
        <ComponentCard>
          <ArchivedOutgoingDocumentTable />
        </ComponentCard>
      </div>
    </>
  );
}
