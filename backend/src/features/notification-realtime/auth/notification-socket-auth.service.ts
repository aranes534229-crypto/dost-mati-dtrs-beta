import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Socket } from "socket.io";
import { Role } from "../../../auth/authorization/enum/roles.enum";
import { NotificationRooms } from "../constants/notifiation-rooms.constant";

export type NotificationSocketRole =
  | "SuperAdmin"
  | "Admin"
  | "ReceiverOfficer"
  | "Division";

export interface NotificationSocketIdentity {
  userId: string;
  role: NotificationSocketRole;
  divisionId: string | null;
}

interface NotificationJwtPayload {
  sub?: string;
  userId?: string;
  role?: string;
  role_id?: string;
  division_id?: string | null;
  divisionId?: string | null;
}

@Injectable()
export class NotificationSocketAuthService {
  constructor(private readonly jwtService: JwtService) {}

  async authenticate(client: Socket): Promise<NotificationSocketIdentity> {
    const token = this.getAccessToken(client);

    if (!token) {
      throw new UnauthorizedException("Authentication required.");
    }

    let payload: NotificationJwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<NotificationJwtPayload>(token);
    } catch {
      throw new UnauthorizedException("Invalid or expired token.");
    }

    const userId = payload.sub ?? payload.userId;

    // The access token carries `role_id` (numeric); socket identity needs the
    // role name. Resolve it via the Role enum rather than a missing `role` claim.
    const roleId = payload.role_id ? Number(payload.role_id) : undefined;
    const role = roleId !== undefined ? Role[roleId] : undefined;

    if (!userId || !this.isValidRole(role)) {
      throw new UnauthorizedException("Invalid authentication claims.");
    }

    const divisionId = payload.division_id ?? payload.divisionId ?? null;

    if (role === "Division" && !divisionId) {
      throw new UnauthorizedException("Division identity is missing.");
    }

    return {
      userId,
      role,
      divisionId,
    };
  }

  private getAccessToken(client: Socket): string | null {
    const cookieHeader = client.handshake.headers.cookie;

    if (!cookieHeader) {
      return null;
    }

    const cookies = cookieHeader.split(";");

    for (const cookie of cookies) {
      const separatorIndex = cookie.indexOf("=");

      if (separatorIndex === -1) {
        continue;
      }

      const name = cookie.slice(0, separatorIndex).trim();
      const value = cookie.slice(separatorIndex + 1).trim();

      if (name === "access_token") {
        return decodeURIComponent(value);
      }
    }

    return null;
  }

  private isValidRole(role: string | undefined): role is NotificationSocketRole {
    return (
      role === "SuperAdmin" ||
      role === "Admin" ||
      role === "ReceiverOfficer" ||
      role === "Division"
    );
  }
  getRooms(identity: NotificationSocketIdentity): string[] {
    const rooms = [NotificationRooms.self(identity.userId)];

    switch (identity.role) {
      case "SuperAdmin":
        rooms.push(NotificationRooms.superAdmin());
        break;

      case "Admin":
        rooms.push(NotificationRooms.admin(), NotificationRooms.user(identity.userId));
        break;

      case "ReceiverOfficer":
        rooms.push(NotificationRooms.user(identity.userId));
        break;

      case "Division":
        if (identity.divisionId) {
          rooms.push(NotificationRooms.division(identity.divisionId));
        }
        break;
    }

    return rooms;
  }
}
