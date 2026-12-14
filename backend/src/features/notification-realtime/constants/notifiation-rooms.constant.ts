export const NotificationRooms = {
  admin: () => "role:admin",
  superAdmin: () => "role:super_admin",
  division: (divisionId: string) => `division:${divisionId}`,
  user: (userId: string) => `user:${userId}`,
  // Joined by every socket. Never a delivery target, only used for .except().
  self: (userId: string) => `self:${userId}`,
} as const;
