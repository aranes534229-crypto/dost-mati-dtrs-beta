import {
  DocumentAuditDirection,
  DocumentAuditEvent,
} from "../entity/document-audit.entity";

export interface DocumentAuditActorResponse {
  full_name: string;
  role: string;
  position: string | null;
}

export class DocumentAuditResponseDto {
  id!: string;
  document_id!: string | null;
  tracking_code!: string;
  direction!: DocumentAuditDirection;
  subject!: string;
  event!: DocumentAuditEvent;
  actor_id!: string | null;
  actor!: DocumentAuditActorResponse | null;
  created_at!: Date;
}
