import { OutgoingDocumentStatus } from "../../entities/outgoing-document-entity";

export class ArchivedOutgoingDocumentResponseDto {
  id!: string;
  document_file_id!: string;

  file_name!: string;
  object_key!: string;
  code!: string | null;

  tracking_sequence!: string;

  subject!: string;
  to!: string;
  summary!: string;

  date_prepared!: string;
  date_received!: string | null;
  received_by!: string | null;

  status!: OutgoingDocumentStatus;

  created_at!: Date;

  uploader_id!: string | null;
  uploader_name!: string | null;
  uploader_position!: string | null;

  archived_at!: Date;
  archived_by_id!: string | null;
  archived_by_name!: string | null;
  archived_by_position!: string | null;
}
