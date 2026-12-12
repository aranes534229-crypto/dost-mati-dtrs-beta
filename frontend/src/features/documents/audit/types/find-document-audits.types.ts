import type { DocumentAuditDirection, DocumentAuditEvent } from "./document-audit.types";

export interface FindDocumentAuditsParams {
  limit?: number;
  search?: string;
  direction?: DocumentAuditDirection;
  event?: DocumentAuditEvent;
  cursor?: string;
}
