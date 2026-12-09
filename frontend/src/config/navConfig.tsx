import type { Roles, User } from "../context/currentUser/curr-user.type";
import { UserManagementPermissionEnum } from "../features/auth/authorization/enum/user-management-permission";
import { hasUserManagementPermission } from "../features/auth/authorization/helpers/has-user-management-permission";
import {
  AdministrationIcon,
  ArchiveIcon,
  AssignedDocumentsIcon,
  DocsIcon,
  Document,
  GridIcon,
  Intake,
  Notification,
  SettingIcon,
  SystemLogsIcon,
  Tracking,
  Upload,
} from "../icons";

export interface NavItem {
  name: string;
  icon: React.ReactNode;
  path?: string;
  roles: Roles[];
  hasPermission?: (user: User) => boolean;
  subItems?: NavSubItem[];
}

export interface NavSubItem {
  name: string;
  path: string;
  roles: Roles[];
  hasPermission?: (user: User) => boolean;
}

// Super Admin
const SUPER_ADMIN_ROUTES: NavItem[] = [
  {
    name: "Logs",
    path: "/activities",
    icon: <SystemLogsIcon />,
    roles: [1],
  },
  {
    name: "Setting",
    path: "/Seting",
    icon: <SettingIcon />,
    roles: [1],
  },
];

// Super Admin: single "Documents" dropdown containing everything
const SUPER_ADMIN_DOCUMENT_ROUTES: NavItem[] = [
  {
    name: "Documents",
    icon: <DocsIcon />,
    roles: [1],
    subItems: [
      { name: "New", path: "/upload-direct", roles: [1] },
      { name: "Extracted", path: "/extracted-queues", roles: [1] },
      { name: "Incoming", path: "/incoming", roles: [1] },
      { name: "Outgoing", path: "/outgoing", roles: [1] },
      { name: "Audit", path: "/document-audit", roles: [1] },
    ],
  },
];

// Admin: documents split into two separate dropdowns
const ADMIN_DOCUMENT_ROUTES: NavItem[] = [
  {
    name: "Intake",
    icon: <Intake />,
    roles: [2],
    subItems: [
      { name: "New", path: "/upload-direct", roles: [2] },
      { name: "Extracted", path: "/extracted-queues", roles: [2] },
    ],
  },
  {
    name: "Tracking",
    icon: <Tracking />,
    roles: [2],
    subItems: [
      { name: "Incoming", path: "/incoming", roles: [2] },
      { name: "Outgoing", path: "/outgoing", roles: [2] },
      { name: "Stale", path: "/admin/stale-documents", roles: [2] },
      { name: "Audit", path: "/document-audit", roles: [2] },
    ],
  },
];

// Archived: Super Admin + Admin
const ARCHIVED_ROUTES: NavItem[] = [
  {
    name: "Archived",
    icon: <ArchiveIcon />,
    roles: [1, 2],
    subItems: [
      { name: "Incoming", path: "/archived/incoming", roles: [1, 2] },
      { name: "Outgoing", path: "/archived/outgoing", roles: [1, 2] },
    ],
  },
];

// Receiver Officer
const RECEIVER_ROUTES: NavItem[] = [
  {
    name: "Submit",
    path: "/incoming-upload",
    icon: <Upload />,
    roles: [3],
  },
  {
    name: "Uploads",
    path: "/my-uploads",
    icon: <Document />,
    roles: [3],
  },
];

// Division
const DIVISION_ROUTES: NavItem[] = [
  {
    name: "Assigned",
    path: "/division/routed-documents",
    icon: <AssignedDocumentsIcon />,
    roles: [4],
  },
];

// Main Navigation
export const NAV_ITEMS: NavItem[] = [
  {
    name: "Dashboard",
    icon: <GridIcon />,
    path: "/",
    roles: [1, 2, 3, 4],
  },

  // Super Admin: one Documents dropdown
  ...SUPER_ADMIN_DOCUMENT_ROUTES,

  // Admin: two document dropdowns
  ...ADMIN_DOCUMENT_ROUTES,

  // Super Admin + Admin: Archived dropdown
  ...ARCHIVED_ROUTES,

  // Receiver Officer: separate top-level navigation
  ...RECEIVER_ROUTES,

  // Division
  ...DIVISION_ROUTES,

  // Notifications
  {
    name: "Notification",
    icon: <Notification />,
    path: "/notification",
    roles: [1, 2, 3, 4],
  },
];

// Other Navigation
export const OTHERS_NAV_ITEMS: NavItem[] = [
  {
    name: "Admin",
    icon: <AdministrationIcon />,
    roles: [1, 2],
    subItems: [
      {
        name: "Users",
        path: "/users",
        roles: [1, 2],
        hasPermission: (user) =>
          hasUserManagementPermission(user, UserManagementPermissionEnum.View),
      },
      {
        name: "Disabled",
        path: "/disable",
        roles: [1, 2],
        hasPermission: (user) =>
          hasUserManagementPermission(user, UserManagementPermissionEnum.Disable),
      },
      {
        name: "Divisions",
        path: "/divisions",
        roles: [1, 2],
        hasPermission: (user) =>
          hasUserManagementPermission(user, UserManagementPermissionEnum.View),
      },
      {
        name: "Access",
        path: "/access",
        roles: [1],
      },
    ],
  },

  ...SUPER_ADMIN_ROUTES,
];
