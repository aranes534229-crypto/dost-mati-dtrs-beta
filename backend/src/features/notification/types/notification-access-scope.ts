import { Role } from "../../../auth/authorization/enum/roles.enum";

export interface NotificationAccessScope {
  userId: string;
  role: Role;
  divisionId: string | null;
}
