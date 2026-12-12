import {
  BadgeCheck,
  Bell,
  CheckCircle2,
  ClipboardList,
  FileInput,
  FileOutput,
  Hourglass,
  type LucideIcon,
  RefreshCw,
  Route,
  ShieldCheck,
  Undo2,
  XCircle,
} from "lucide-react";
import { NotificationAudience, NotificationType } from "../enums/notification.enums";

export type NotificationTone = "info" | "success" | "warning" | "danger" | "neutral";

export type NotificationCategory =
  | "documents"
  | "assignments"
  | "routing"
  | "queue"
  | "account";

export interface NotificationMeta {
  label: string;
  category: NotificationCategory;
  /** info = new item · success = completed · warning = needs attention · danger = rejected */
  tone: NotificationTone;
  icon: LucideIcon;
}

export const NOTIFICATION_META: Record<NotificationType, NotificationMeta> = {
  [NotificationType.INCOMING_CREATED]: {
    label: "Incoming document received",
    category: "documents",
    tone: "info",
    icon: FileInput,
  },
  [NotificationType.INCOMING_CREATED_FROM_QUEUE]: {
    label: "Incoming document from queue",
    category: "documents",
    tone: "info",
    icon: FileInput,
  },
  [NotificationType.OUTGOING_CREATED]: {
    label: "Outgoing document created",
    category: "documents",
    tone: "info",
    icon: FileOutput,
  },
  [NotificationType.INCOMING_STATUS_CHANGED]: {
    label: "Incoming status changed",
    category: "documents",
    tone: "neutral",
    icon: RefreshCw,
  },
  [NotificationType.OUTGOING_STATUS_CHANGED]: {
    label: "Outgoing status changed",
    category: "documents",
    tone: "neutral",
    icon: RefreshCw,
  },
  [NotificationType.MAIN_OFFICE_ASSIGNMENT_CREATED]: {
    label: "Main office assignment",
    category: "assignments",
    tone: "warning",
    icon: ClipboardList,
  },
  [NotificationType.MAIN_OFFICE_ASSIGNMENT_ACTION_SUBMITTED]: {
    label: "Main office action submitted",
    category: "assignments",
    tone: "success",
    icon: CheckCircle2,
  },
  [NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED]: {
    label: "Division action submitted",
    category: "assignments",
    tone: "success",
    icon: CheckCircle2,
  },
  [NotificationType.DIVISION_ASSIGNMENT_CREATED]: {
    label: "New division assignment",
    category: "assignments",
    tone: "warning",
    icon: ClipboardList,
  },
  [NotificationType.DOCUMENT_ROUTED]: {
    label: "Document routed",
    category: "routing",
    tone: "info",
    icon: Route,
  },
  [NotificationType.DOCUMENT_UNROUTED]: {
    label: "Document unrouted",
    category: "routing",
    tone: "warning",
    icon: Undo2,
  },
  [NotificationType.DIVISION_DOCUMENT_STATUS_CHANGED]: {
    label: "Routed document status changed",
    category: "routing",
    tone: "neutral",
    icon: RefreshCw,
  },
  [NotificationType.QUEUE_DOCUMENT_CREATED]: {
    label: "Queue document awaiting approval",
    category: "queue",
    tone: "warning",
    icon: Hourglass,
  },
  [NotificationType.QUEUE_DOCUMENT_APPROVED]: {
    label: "Queue document approved",
    category: "queue",
    tone: "success",
    icon: BadgeCheck,
  },
  [NotificationType.QUEUE_DOCUMENT_INVALIDATED]: {
    label: "Queue document invalidated",
    category: "queue",
    tone: "danger",
    icon: XCircle,
  },
  [NotificationType.USER_ACCESS_CONTROL_CHANGED]: {
    label: "Access permissions updated",
    category: "account",
    tone: "warning",
    icon: ShieldCheck,
  },
};

/** Used if the backend ever sends a type this client doesn't know yet. */
export const FALLBACK_META: NotificationMeta = {
  label: "Notification",
  category: "documents",
  tone: "neutral",
  icon: Bell,
};

export function getNotificationMeta(type: NotificationType): NotificationMeta {
  return NOTIFICATION_META[type] ?? FALLBACK_META;
}

export const CATEGORY_ORDER: NotificationCategory[] = [
  "documents",
  "assignments",
  "routing",
  "queue",
  "account",
];

export const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  documents: "Documents",
  assignments: "Assignments",
  routing: "Routing",
  queue: "Queue",
  account: "Account",
};

export const AUDIENCE_LABEL: Record<NotificationAudience, string> = {
  [NotificationAudience.USER]: "Personal",
  [NotificationAudience.DIVISION]: "Your division",
  [NotificationAudience.ADMIN_AND_SUPER_ADMIN]: "All admins",
};

/**
 * Icon colour and the unread accent bar. Icons and badges carry no background fill;
 * colour is the only tone signal. Neutral uses brand blue for the bar so an unread
 * row is always visible.
 */
export const TONE_STYLES: Record<NotificationTone, { icon: string; bar: string }> = {
  info: {
    icon: "text-secondary dark:text-blue-300",
    bar: "bg-secondary",
  },
  success: {
    icon: "text-success-600 dark:text-success-400",
    bar: "bg-success-500",
  },
  warning: {
    icon: "text-warning-600 dark:text-warning-400",
    bar: "bg-warning-500",
  },
  danger: {
    icon: "text-error-600 dark:text-error-400",
    bar: "bg-error-500",
  },
  neutral: {
    icon: "text-gray-500 dark:text-gray-400",
    bar: "bg-secondary",
  },
};

/**
 * Role ids follow the order in `RoleName`:
 * 1 super_admin · 2 admin · 3 receiver_officer · 4 division
 */
export const ROLE_ID = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  RECEIVER_OFFICER: 3,
  DIVISION: 4,
} as const;

const ADMIN_AND_SUPER_ADMIN_TYPES: NotificationType[] = [
  NotificationType.INCOMING_CREATED,
  NotificationType.QUEUE_DOCUMENT_CREATED,
  NotificationType.INCOMING_CREATED_FROM_QUEUE,
  NotificationType.OUTGOING_CREATED,
  NotificationType.INCOMING_STATUS_CHANGED,
  NotificationType.OUTGOING_STATUS_CHANGED,
  NotificationType.MAIN_OFFICE_ASSIGNMENT_CREATED,
  NotificationType.MAIN_OFFICE_ASSIGNMENT_ACTION_SUBMITTED,
  NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
];

/**
 * Which notification types each role may filter by. Each role only ever sees
 * the types it can actually receive, nothing else.
 * USER_ACCESS_CONTROL_CHANGED is admin-only (not super admin).
 */
const FILTERABLE_TYPES_BY_ROLE: Record<number, NotificationType[]> = {
  [ROLE_ID.SUPER_ADMIN]: ADMIN_AND_SUPER_ADMIN_TYPES,
  [ROLE_ID.ADMIN]: [
    ...ADMIN_AND_SUPER_ADMIN_TYPES,
    NotificationType.USER_ACCESS_CONTROL_CHANGED,
  ],
  [ROLE_ID.RECEIVER_OFFICER]: [
    NotificationType.QUEUE_DOCUMENT_APPROVED,
    NotificationType.QUEUE_DOCUMENT_INVALIDATED,
  ],
  [ROLE_ID.DIVISION]: [
    NotificationType.DOCUMENT_ROUTED,
    NotificationType.DOCUMENT_UNROUTED,
    NotificationType.DIVISION_DOCUMENT_STATUS_CHANGED,
    NotificationType.DIVISION_ASSIGNMENT_CREATED,
    NotificationType.DIVISION_ASSIGNMENT_ACTION_SUBMITTED,
  ],
};

export interface TypeOptionGroup {
  category: NotificationCategory;
  label: string;
  options: { value: NotificationType; label: string }[];
}

/** Type filter options for the current role, grouped by category. */
export function getTypeOptionGroups(roleId: number | undefined): TypeOptionGroup[] {
  const allowed = roleId === undefined ? [] : (FILTERABLE_TYPES_BY_ROLE[roleId] ?? []);
  const byCategory = new Map<NotificationCategory, TypeOptionGroup["options"]>();

  allowed.forEach((type) => {
    const meta = getNotificationMeta(type);
    const list = byCategory.get(meta.category) ?? [];
    list.push({ value: type, label: meta.label });
    byCategory.set(meta.category, list);
  });

  return CATEGORY_ORDER.filter((category) => byCategory.has(category)).map(
    (category) => ({
      category,
      label: CATEGORY_LABEL[category],
      options: byCategory.get(category)!,
    }),
  );
}

export function getScopeDescription(roleId: number | undefined): {
  headline: string;
  body: string;
} {
  if (roleId === ROLE_ID.SUPER_ADMIN) {
    return {
      headline: "Office-wide document activity.",
      body: "You see broadcasts sent to all admins. Marking one as read only affects your own inbox.",
    };
  }
  if (roleId === ROLE_ID.ADMIN) {
    return {
      headline: "Office-wide document activity.",
      body: "You see broadcasts sent to all admins, plus changes to your own access permissions. Marking one as read only affects your own inbox.",
    };
  }
  if (roleId === ROLE_ID.DIVISION) {
    return {
      headline: "Updates for your division.",
      body: "Division notices are shared with everyone in your division. Marking one as read only affects you.",
    };
  }
  return {
    headline: "Decisions on your queue submissions.",
    body: "You'll see when a queue document is approved or invalidated.",
  };
}
