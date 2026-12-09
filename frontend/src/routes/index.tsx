import { createBrowserRouter } from "react-router";
import AccessControlPage from "../features/access-control/components/AccessControlPage";
import ResetPassword from "../features/auth/authentication/components/ResetPassword";
import SignIn from "../features/auth/authentication/components/SignIn";
import { UserManagementPermissionEnum } from "../features/auth/authorization/enum/user-management-permission";
import { hasPermission } from "../features/auth/authorization/helpers/has-permission";
import PermissionRoute from "../features/auth/authorization/PermissionRoute";
import PublicRoute from "../features/auth/authorization/PublicRoute";
import ProtectedRoute from "../features/auth/authorization/protectedRoute";
import RoleRoute from "../features/auth/authorization/RoleRoutes";
import AdminDashboard from "../features/dashboards/admin/components/AdminDashboard";
import DivisionDashboard from "../features/dashboards/division/components/DivisionDashboard";
import SuperAdminDashboard from "../features/dashboards/super-admin/components/SuperAdminDashboard";
import DisabledUsersPage from "../features/disabled-user-management/components/DisabledUsersPage";
import DivisionManagementPage from "../features/divisions/components/DivisionManagementPage";
import ExtractedQueuePage from "../features/documents/extracted-queue/queue-list/ExtractedQueuePage";
import ExtractedQueueReviewPage from "../features/documents/extracted-queue/review/ExtraxtedQueueReviewPage";
import MyUploadedDocumentsPage from "../features/documents/extracted-queue-receiver/list-components/MyUploadedDocumentsPage";
import MyUploadedDocumentDetailsPage from "../features/documents/extracted-queue-receiver/view-components/MyUploadedDocumentDetailsPage";
import DirectUploadPage from "../features/documents/extraction/admins/components/DirectUploadPage";
import ReceiverUploadPage from "../features/documents/extraction/receiver/components/ReceiverUploadPage";
import ArchivedIncomingDocumentsPage from "../features/documents/incoming/archived/components/ArchivedIncomingDocumentPage";
import IncomingDocumentDetailsPage from "../features/documents/incoming/detials-page/components/IncomingDocumentDetailsPage";
import DivisionIncomingDocumentDetailsPage from "../features/documents/incoming/division-details-page/components/DivisionIncomingDocumentPage";
import DivisionIncomingDocumentsPage from "../features/documents/incoming/division-list/component/DivisionIncomingDocumentPage";
import IncomingDocumentsPage from "../features/documents/incoming/list/components/IncomingDocumentsPage";
import PublicTrackingPage from "../features/documents/incoming/public-tracking/component/PublicTrackingPage";
import ArchivedOutgoingDocumentsPage from "../features/documents/outgoing/archived/components/ArchivedOutgoingDocumentsPage";
import OutgoingDocumentDetailsPage from "../features/documents/outgoing/details-page/components/OutgoingDocumentDetailsPage";
import OutgoingDocumentsPage from "../features/documents/outgoing/list/components/OutgoingDocumentPage";
import UserManagementPage from "../features/user-management/components/UserManagementPage";
import AppLayout from "../layout/AppLayout";
import ReceiverDashboard from "../pages/Dashboard/ReceiverDashboard";
import StaleDocumentsPage from "../pages/Dashboard/StaleDocumentsPage";
import InvalidDocumentPage from "../pages/document/InvalidDocumentPage";
import InvalidDocumentsPage from "../pages/document/InvalidDocumentsPage";
import SystemLogsPage from "../pages/Logs/SystemLogsPage";
import NotificationPage from "../pages/notification/NotificationPage";
import NotFound from "../pages/OtherPage/NotFound";
import Unauthorized from "../pages/OtherPage/Unauthorized";
import { DashboardRedirect, UploadRedirect } from "./Redirect";

type RouteType = {
  path: string;
  element: React.JSX.Element;
};

const GLOBAL_ROUTES: RouteType[] = [
  {
    path: "/notification",
    element: <NotificationPage />,
  },
  {
    path: "/upload",
    element: <UploadRedirect />,
  },
];

const ADMINISTRATION_ROUTES: RouteType[] = [
  {
    path: "/incoming",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <IncomingDocumentsPage />
      </RoleRoute>
    ),
  },
  {
    path: "/incoming/:id",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <IncomingDocumentDetailsPage />
      </RoleRoute>
    ),
  },

  {
    path: "/outgoing",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <OutgoingDocumentsPage />
      </RoleRoute>
    ),
  },

  {
    path: "/outgoing/:id",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <OutgoingDocumentDetailsPage />
      </RoleRoute>
    ),
  },

  // Upload Routes
  {
    path: "/upload-direct",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <DirectUploadPage />
      </RoleRoute>
    ),
  },

  {
    path: "/extracted-queues",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <ExtractedQueuePage />
      </RoleRoute>
    ),
  },
  {
    path: "/extracted-queues/:id",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <ExtractedQueueReviewPage />
      </RoleRoute>
    ),
  },

  {
    path: "/upload-invalid",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <InvalidDocumentsPage />
      </RoleRoute>
    ),
  },
];

const ARCHIVED_ROUTES: RouteType[] = [
  {
    path: "/archived/incoming",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <ArchivedIncomingDocumentsPage />
      </RoleRoute>
    ),
  },
  {
    path: "/archived/outgoing",
    element: (
      <RoleRoute allowedRoles={[1, 2]}>
        <ArchivedOutgoingDocumentsPage />
      </RoleRoute>
    ),
  },
];

const SUPER_ADMIN_ROUTES: RouteType[] = [
  {
    path: "/super-admin/dashboard",
    element: (
      <RoleRoute allowedRoles={[1]}>
        <SuperAdminDashboard />
      </RoleRoute>
    ),
  },
  {
    path: "/users",
    element: (
      <PermissionRoute
        hasPermission={(user) =>
          hasPermission(
            user.permissions.user_management_permissions,
            UserManagementPermissionEnum.View,
          )
        }
      >
        <UserManagementPage />
      </PermissionRoute>
    ),
  },
  {
    path: "/divisions",
    element: (
      <PermissionRoute
        hasPermission={(user) =>
          hasPermission(
            user.permissions.user_management_permissions,
            UserManagementPermissionEnum.View,
          )
        }
      >
        <DivisionManagementPage />
      </PermissionRoute>
    ),
  },

  {
    path: "/disable",
    element: (
      <PermissionRoute
        hasPermission={(user) =>
          hasPermission(
            user.permissions.user_management_permissions,
            UserManagementPermissionEnum.Disable,
          )
        }
      >
        <DisabledUsersPage />
      </PermissionRoute>
    ),
  },

  {
    path: "/access",
    element: (
      <RoleRoute allowedRoles={[1]}>
        <AccessControlPage />
      </RoleRoute>
    ),
  },
  {
    path: "/activities",
    element: (
      <RoleRoute allowedRoles={[1]}>
        <SystemLogsPage />
      </RoleRoute>
    ),
  },
  {
    path: "/setting",
    element: (
      <RoleRoute allowedRoles={[1]}>
        <>System Configuration</>
      </RoleRoute>
    ),
  },
];

const ADMIN_ROUTES: RouteType[] = [
  {
    path: "/admin/dashboard",
    element: (
      <RoleRoute allowedRoles={[2]}>
        <AdminDashboard />
      </RoleRoute>
    ),
  },
  {
    path: "/admin/stale-documents",
    element: (
      <RoleRoute allowedRoles={[2]}>
        <StaleDocumentsPage />
      </RoleRoute>
    ),
  },
];

const RECEIVING_OFFICER_ROUTES: RouteType[] = [
  {
    path: "/receiving-officer/dashboard",
    element: <ReceiverDashboard />,
  },
  {
    path: "/incoming-upload",
    element: <ReceiverUploadPage />,
  },
  {
    path: "/my-uploads",
    element: <MyUploadedDocumentsPage />,
  },

  {
    path: "/my-uploads/:id",
    element: <MyUploadedDocumentDetailsPage />,
  },
  {
    path: "/invalid-documents",
    element: <InvalidDocumentPage />,
  },
];

const DIVISION_ROUTE: RouteType[] = [
  {
    path: "/division/dashboard",
    element: (
      <RoleRoute allowedRoles={[4]}>
        <DivisionDashboard />
      </RoleRoute>
    ),
  },
  {
    path: "/division/routed-documents",
    element: (
      <RoleRoute allowedRoles={[4]}>
        <DivisionIncomingDocumentsPage />,
      </RoleRoute>
    ),
  },

  {
    path: "/incoming-route/:incomingDocumentId",
    element: (
      <RoleRoute allowedRoles={[4]}>
        <DivisionIncomingDocumentDetailsPage />
      </RoleRoute>
    ),
  },
];

export const router = createBrowserRouter([
  {
    path: "/signin",
    element: (
      <PublicRoute>
        <SignIn />
      </PublicRoute>
    ),
  },

  {
    path: "/reset-password/:token",
    element: (
      <PublicRoute>
        <ResetPassword />
      </PublicRoute>
    ),
  },

  {
    path: "/document/track/:token",
    element: <PublicTrackingPage />,
  },

  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      ...GLOBAL_ROUTES,
      ...ADMINISTRATION_ROUTES,
      ...SUPER_ADMIN_ROUTES,
      ...ADMIN_ROUTES,
      ...RECEIVING_OFFICER_ROUTES,
      ...DIVISION_ROUTE,
      ...ARCHIVED_ROUTES,
      {
        path: "/",
        element: <DashboardRedirect />,
      },
    ],
  },

  {
    path: "/unauthorized",
    element: <Unauthorized />,
  },

  {
    path: "*",
    element: <NotFound />,
  },
]);
