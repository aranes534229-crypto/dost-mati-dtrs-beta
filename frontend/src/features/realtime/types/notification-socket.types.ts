export type NotificationSocketStatus = "connected" | "connecting" | "disconnected";

export type NotificationType =
  // Incoming documents
  | "incoming_created"
  | "incoming_created_from_queue"
  | "incoming_status_changed"

  // Outgoing documents
  | "outgoing_created"
  | "outgoing_status_changed"

  // Main office assignments
  | "main_office_assignment_created"
  | "main_office_assignment_action_submitted"

  // Division assignments
  | "division_assignment_action_submitted"
  | "division_assignment_created"

  // User-specific
  | "user_access_control_changed"

  // Queue
  | "queue_document_created"
  | "queue_document_approved"
  | "queue_document_invalidated"

  // Division documents
  | "document_routed"
  | "document_unrouted"
  | "division_document_status_changed";

export interface NotificationChangedPayload {
  notificationId: string;
  type: NotificationType;
}
