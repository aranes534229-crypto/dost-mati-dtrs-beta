export enum NotificationAudience {
  ADMIN_AND_SUPER_ADMIN = "admin_and_super_admin",
  DIVISION = "division",
  USER = "user",
}

export enum NotificationType {
  // Document creation
  INCOMING_CREATED = "incoming_created",
  INCOMING_CREATED_FROM_QUEUE = "incoming_created_from_queue",
  OUTGOING_CREATED = "outgoing_created",

  // Document status changes
  INCOMING_STATUS_CHANGED = "incoming_status_changed",
  OUTGOING_STATUS_CHANGED = "outgoing_status_changed",

  // Main office assignments
  MAIN_OFFICE_ASSIGNMENT_CREATED = "main_office_assignment_created",
  MAIN_OFFICE_ASSIGNMENT_ACTION_SUBMITTED = "main_office_assignment_action_submitted",

  // Routed division assignment actions
  DIVISION_ASSIGNMENT_ACTION_SUBMITTED = "division_assignment_action_submitted",

  // User-specific notifications
  USER_ACCESS_CONTROL_CHANGED = "user_access_control_changed",
  // Queue notifications
  QUEUE_DOCUMENT_CREATED = "queue_document_created",
  QUEUE_DOCUMENT_APPROVED = "queue_document_approved",
  QUEUE_DOCUMENT_INVALIDATED = "queue_document_invalidated",

  // Division notifications
  DOCUMENT_ROUTED = "document_routed",
  DOCUMENT_UNROUTED = "document_unrouted",
  DIVISION_DOCUMENT_STATUS_CHANGED = "division_document_status_changed",
  DIVISION_ASSIGNMENT_CREATED = "division_assignment_created",
}
