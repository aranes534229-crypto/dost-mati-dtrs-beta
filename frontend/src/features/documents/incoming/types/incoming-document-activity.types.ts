import type { IncomingDocumentActivityType } from "../enum/incoming-document-activity-type.enum";

export interface IncomingDocumentActivityMetadata {
  previousStatus?: string;
  newStatus?: string;

  assignmentId?: string;

  officeType?: "MAIN" | "DIVISION";

  divisionId?: string;
  divisionName?: string;

  noticeOfAction?: string;
  actionTaken?: string;
}

export interface IncomingDocumentActivity {
  id: string;
  incoming_document_id: string;

  actor_id: string | null;
  actor_name: string | null;

  activity_type: IncomingDocumentActivityType;
  description: string;

  metadata: IncomingDocumentActivityMetadata;

  created_at: string;
}

export interface FindIncomingDocumentActivitiesParams {
  limit?: number;
  cursor?: string;
}
