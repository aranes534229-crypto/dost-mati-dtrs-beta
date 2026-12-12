export type DocumentAuditDirection = "incoming" | "outgoing";

export type DocumentAuditEvent =
  | "created_from_queue"
  | "created"
  | "archived"
  | "deleted";

export interface DocumentAuditActor {
  full_name: string;
  role: string;
  position: string | null;
}

export interface DocumentAudit {
  id: string;
  document_id: string;
  tracking_code: string;
  direction: DocumentAuditDirection;
  subject: string;
  event: DocumentAuditEvent;
  actor_id: string | null;
  created_at: string;
  actor: DocumentAuditActor | null;
}
