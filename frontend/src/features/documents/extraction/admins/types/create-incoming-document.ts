import type { IncomingDocumentConflict } from "../../../../../lib/is-incoming-document-conflict-error";

export interface CreateIncomingDocumentDto {
  subject: string;
  document_from: string;
  recipient: string;
  date_received: string;
  summary: string;
  force?: boolean;
}

export interface CreateIncomingDocumentInput {
  file: File;
  dto: CreateIncomingDocumentDto;
}

export interface CreateIncomingDocumentResponse {
  id: string;
  documentFileId: string;
  code: string;
  /** Raw tracking token. Only its hash is stored server-side, so it can't be recovered later. */
  trackingToken: string;
}

/** Body of the 409 the backend throws when subject AND document_from already exist. */
export interface IncomingDocumentConflictResponse {
  code: "INCOMING_DOCUMENT_DUPLICATE_CONFLICT";
  message: string;
  conflicts: IncomingDocumentConflict[];
}
