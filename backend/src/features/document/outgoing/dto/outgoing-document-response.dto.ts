import { OutgoingDocumentStatus } from "../entities/outgoing-document-entity";

export class OutgoingDocumentResponseDto {
  id!: string;
  document_file_id!: string;
  file_name!: string;
  object_key!: string;
  code!: string | null;
  tracking_sequence!: string;
  subject!: string;
  to!: string;
  summary!: string;
  status!: OutgoingDocumentStatus;
  date_prepared!: string;
  created_at!: Date;
  uploader_id!: string | null;
  uploader_name!: string | null;
}
