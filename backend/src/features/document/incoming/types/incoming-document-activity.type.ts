import { IncomingDocumentActivityType } from "../enums/incoming-document-activity-type.enum";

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

// Repository params
export interface CreateIncomingDocumentActivity {
  incomingDocumentId: string;
  actorId: string | null;
  activityType: IncomingDocumentActivityType;
  description: string;
  metadata?: IncomingDocumentActivityMetadata;
}

// Service params
export interface ActivityActor {
  incomingDocumentId: string;
  actorId: string | null;
}

export interface StatusUpdatedActivity extends ActivityActor {
  previousStatus: string;
  newStatus: string;
}

export interface DivisionActivity extends ActivityActor {
  divisionId: string;
  divisionName: string;
}

export interface AssignmentActivity extends ActivityActor {
  assignmentId: string;
  officeType: "MAIN" | "DIVISION";
  divisionId?: string;
  divisionName?: string;
  noticeOfAction?: string;
}

export interface AssignmentActionActivity extends AssignmentActivity {
  actionTaken: string;
}
