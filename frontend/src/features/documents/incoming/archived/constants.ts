import type { ArchivedIncomingDocumentSortOrder } from "./types/archived-incoming-document.types";

export const DEFAULT_ARCHIVED_SORT: ArchivedIncomingDocumentSortOrder = "newest_archived";

export const ARCHIVED_SORT_OPTIONS: {
  value: ArchivedIncomingDocumentSortOrder;
  label: string;
}[] = [
  { value: "newest_archived", label: "Newest archived" },
  { value: "oldest_archived", label: "Oldest archived" },
  { value: "newest_upload", label: "Newest uploaded" },
  { value: "oldest_upload", label: "Oldest uploaded" },
  { value: "latest_received", label: "Latest received" },
  { value: "oldest_received", label: "Oldest received" },
];
