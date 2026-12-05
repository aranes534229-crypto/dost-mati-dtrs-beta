export class ArchivedIncomingDocumentResponseDto {
  id!: string;
  document_file_id!: string;

  file_name!: string;
  object_key!: string;
  code!: string | null;

  tracking_sequence!: string;

  subject!: string;
  document_from!: string;
  recipient!: string;
  date_received!: string;

  status!: string;
  summary!: string;

  created_at!: Date;
  updated_at!: Date;

  uploader_id!: string | null;
  uploader_name!: string | null;

  archived_at!: Date;
  archived_by_id!: string | null;
  archived_by_name!: string | null;
  archived_by_position!: string | null;
}
