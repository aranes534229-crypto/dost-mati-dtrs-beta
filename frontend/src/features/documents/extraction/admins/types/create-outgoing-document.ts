export interface CreateOutgoingDocumentDto {
  subject: string;
  to: string;
  date_prepared: string;
  summary: string;
  /** Skips the duplicate check. Only sent after the user chooses "Save anyway". */
  force?: boolean;
}

export interface CreateOutgoingDocumentResponse {
  id: string;
  documentFileId: string;
  code: string;
}

export interface CreateOutgoingDocumentInput {
  file: File;
  dto: CreateOutgoingDocumentDto;
}
