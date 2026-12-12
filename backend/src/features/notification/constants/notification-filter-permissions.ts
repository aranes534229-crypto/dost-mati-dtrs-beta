import { Role } from "../../../auth/authorization/enum/roles.enum";
import { NotificationType } from "../enum/notification.enum";

const ADMIN_AND_SUPER_ADMIN_TYPES = [
  NotificationType.INCOMING_CREATED,
  NotificationType.QUEUE_DOCUMENT_CREATED,
  NotificationType.INCOMING_CREATED_FROM_QUEUE,
  NotificationType.OUTGOING_CREATED,
  NotificationType.INCOMING_STATUS_CHANGED,
  NotificationType.OUTGOING_STATUS_CHANGED,
  NotificationType.MAIN_OFFICE_ASSIGNMENT_CREATED,
  NotificationType.MAIN_OFFICE_ASSIGNMENT_ACTION_SUBMITTED,
  NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
] as const;

export const NOTIFICATION_FILTER_PERMISSIONS: Record<Role, readonly NotificationType[]> =
  {
    [Role.SuperAdmin]: ADMIN_AND_SUPER_ADMIN_TYPES,

    [Role.Admin]: [
      ...ADMIN_AND_SUPER_ADMIN_TYPES,
      NotificationType.USER_ACCESS_CONTROL_CHANGED,
    ],

    [Role.ReceiverOfficer]: [
      NotificationType.QUEUE_DOCUMENT_APPROVED,
      NotificationType.QUEUE_DOCUMENT_INVALIDATED,
    ],

    [Role.Division]: [
      NotificationType.DOCUMENT_ROUTED,
      NotificationType.DOCUMENT_UNROUTED,
      NotificationType.DIVISION_DOCUMENT_STATUS_CHANGED,
      NotificationType.DIVISION_ASSIGNMENT_CREATED,
      NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
    ],
  };
