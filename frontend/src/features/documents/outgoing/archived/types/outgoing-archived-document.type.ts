export type ArchivedOutgoingDocumentSort =
  | "newest_archived"
  | "oldest_archived"
  | "newest_upload"
  | "oldest_upload"
  | "latest_prepared"
  | "oldest_prepared";

export interface FindArchivedOutgoingDocumentsParams {
  limit?: number;
  search?: string;
  sort?: ArchivedOutgoingDocumentSort;
  cursor?: string;
}

export interface ArchivedOutgoingDocumentResponse {
  id: string;
  document_file_id: string;

  file_name: string;
  object_key: string;
  code: string;

  tracking_sequence: string;

  subject: string;
  to: string;
  summary: string;

  date_prepared: string;
  date_received: string | null;
  received_by: string | null;

  status: "for_release" | "released" | "completed";

  created_at: string;

  uploader_id: string | null;
  uploader_name: string | null;
  uploader_position: string | null;

  archived_at: string;
  archived_by_id: string | null;
  archived_by_name: string | null;
  archived_by_position: string | null;
}

export interface ArchivedOutgoingDocumentsResponse {
  data: ArchivedOutgoingDocumentResponse[];
  nextCursor: string | null;
}
