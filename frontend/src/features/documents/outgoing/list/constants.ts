import type {
  OutgoingDocumentDateField,
  OutgoingDocumentSort,
  OutgoingDocumentStatus,
} from "./types/outgoing-document.type";

/** "" means "all statuses". */
export type StatusFilter = OutgoingDocumentStatus | "";

export const DEFAULT_SORT: OutgoingDocumentSort = "newest";
export const DEFAULT_DATE_FIELD: OutgoingDocumentDateField = "uploadDate";
export const DEFAULT_STATUS: StatusFilter = "";

export const DATE_FIELD_OPTIONS: { value: OutgoingDocumentDateField; label: string }[] = [
  { value: "uploadDate", label: "Upload date" },
  { value: "datePrepared", label: "Date prepared" },
];

export const SORT_OPTIONS: { value: OutgoingDocumentSort; label: string }[] = [
  { value: "newest", label: "Newest upload" },
  { value: "oldest", label: "Oldest upload" },
  { value: "latest_prepared", label: "Latest prepared date" },
  { value: "subject_asc", label: "Subject A–Z" },
];

export const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "for_release", label: "For release" },
  { value: "released", label: "Released" },
  { value: "completed", label: "Completed" },
];

export function getDateFieldLabel(field: OutgoingDocumentDateField): string {
  return DATE_FIELD_OPTIONS.find((o) => o.value === field)?.label ?? field;
}
