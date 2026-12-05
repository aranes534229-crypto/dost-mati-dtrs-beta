export type ArchivedIncomingDocumentSortOrder =
  | "newest_archived"
  | "oldest_archived"
  | "newest_upload"
  | "oldest_upload"
  | "latest_received"
  | "oldest_received";

export interface FindArchivedIncomingDocumentsParams {
  limit?: number;
  search?: string;
  sort?: ArchivedIncomingDocumentSortOrder;
  cursor?: string;
}

export interface ArchivedIncomingDocumentResponse {
  id: string;
  document_file_id: string;

  file_name: string;
  object_key: string;
  code: string;

  tracking_sequence: number | string;

  subject: string;
  document_from: string;
  recipient: string;
  date_received: string;

  status: "pending" | "ongoing" | "complete";
  summary: string;

  created_at: string;
  updated_at: string;

  uploader_id: string | null;
  uploader_name: string | null;

  archived_at: string;
  archived_by_id: string | null;
  archived_by_name: string | null;
  archived_by_position: string | null;
}
