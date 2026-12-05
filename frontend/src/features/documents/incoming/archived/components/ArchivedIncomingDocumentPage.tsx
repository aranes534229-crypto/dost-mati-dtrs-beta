import ComponentCard from "../../../../../components/common/ComponentCard";
import PageBreadcrumb from "../../../../../components/common/PageBreadCrumb";
import PageMeta from "../../../../../components/common/PageMeta";
import ArchivedIncomingDocumentTable from "./ArchivedIncomingDocumentTable";

export default function ArchivedIncomingDocumentsPage() {
  return (
    <>
      <PageMeta
        title="Incoming Archived | Document Tracking System"
        description="Browse archived incoming documents — search and sort."
      />
      <PageBreadcrumb pageTitle="Incoming Archived | " />
      <div className="space-y-6">
        <ComponentCard>
          <ArchivedIncomingDocumentTable />
        </ComponentCard>
      </div>
    </>
  );
}
