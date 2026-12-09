import { UserManagementPermissions } from "../../../features/permissions/type/user-management-permissions";
import { Role } from "../../authorization/enum/roles.enum";

export interface AuthenticatedUser {
  id: string;
  email: string;
  full_name: string;
  position: string | null;
  role_id: Role;
  division_id: string | null;
  permissions: {
    user_management_permissions: UserManagementPermissions | null;
  };
}
