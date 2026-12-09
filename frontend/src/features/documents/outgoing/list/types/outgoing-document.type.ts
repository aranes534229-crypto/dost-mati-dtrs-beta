export type OutgoingDocumentSort =
  | "newest"
  | "oldest"
  | "latest_prepared"
  | "subject_asc";

export type OutgoingDocumentDateField = "uploadDate" | "datePrepared";

export type OutgoingDocumentStatus = "for_release" | "released" | "completed";

export interface FindOutgoingDocumentsParams {
  limit?: number;
  search?: string;
  status?: OutgoingDocumentStatus;
  dateField?: OutgoingDocumentDateField;
  startDate?: string;
  endDate?: string;
  sort?: OutgoingDocumentSort;
  cursor?: string;
}

export interface OutgoingDocumentResponse {
  id: string;
  document_file_id: string;
  file_name: string;
  object_key: string;
  code: string | null;
  tracking_sequence: string;
  subject: string;
  to: string;
  summary: string;
  status: OutgoingDocumentStatus;
  date_prepared: string;
  created_at: string;
  uploader_id: string | null;
  uploader_name: string | null;
}
