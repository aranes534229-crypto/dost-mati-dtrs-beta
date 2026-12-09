import type { ArchivedOutgoingDocumentSort } from "./types/outgoing-archived-document.type";

export const DEFAULT_ARCHIVED_SORT: ArchivedOutgoingDocumentSort = "newest_archived";

export const ARCHIVED_SORT_OPTIONS: {
  value: ArchivedOutgoingDocumentSort;
  label: string;
}[] = [
  { value: "newest_archived", label: "Newest archived" },
  { value: "oldest_archived", label: "Oldest archived" },
  { value: "newest_upload", label: "Newest uploaded" },
  { value: "oldest_upload", label: "Oldest uploaded" },
  { value: "latest_prepared", label: "Latest prepared" },
  { value: "oldest_prepared", label: "Oldest prepared" },
];
