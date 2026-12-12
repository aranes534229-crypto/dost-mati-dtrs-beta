import { NotificationAudience, NotificationType } from "../enum/notification.enum";

export interface CreateNotificationInput {
  type: NotificationType;
  audience: NotificationAudience;
  title: string;
  message: string;
  metadata?: Record<string, unknown> | null;
  receiverId?: string | null;
  divisionId?: string | null;
  actorId?: string | null;
}

export interface BaseDocumentNotificationInput {
  documentId: string;
  documentCode?: string | null;
  subject: string;
  actorId: string | null;
}

export interface DocumentStatusNotificationInput extends BaseDocumentNotificationInput {
  previousStatus: string;
  newStatus: string;
}

export interface AssignmentNotificationInput extends BaseDocumentNotificationInput {
  assignmentId: string;
  divisionId: string;
  divisionName?: string;
}

export interface SingleAssignmentNotificationInput extends BaseDocumentNotificationInput {
  assignmentId: string;
}

export interface MainOfficeAssignmentNotificationInput
  extends BaseDocumentNotificationInput {
  assignmentIds: string[];
}

export interface DivisionAssignmentNotificationInput
  extends BaseDocumentNotificationInput {
  divisionId: string;
  divisionName?: string;
  assignmentIds: string[];
}

export interface QueueNotificationInput {
  queueDocumentId: string;
  receiverId: string;
  subject?: string;
  actorId: string | null;
}

export type AdminQueueNotificationInput = Omit<
  QueueNotificationInput,
  "receiverId" | "subject"
> & {
  subject: string | null;
};

export interface UserAccessControlNotificationInput {
  receiverId: string;
  actorId: string | null;
}
