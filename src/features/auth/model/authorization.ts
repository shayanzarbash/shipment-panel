import type { CurrentUser, UserRole } from "@/src/entities/user";

export type Permission =
  | "shipment:bulk-select"
  | "shipment:read"
  | "shipment:resolve-exception"
  | "shipment:supervise";

const permissionsByRole: Record<UserRole, Permission[]> = {
  "operations-supervisor": [
    "shipment:bulk-select",
    "shipment:read",
    "shipment:resolve-exception",
    "shipment:supervise",
  ],
  "operations-user": ["shipment:read", "shipment:resolve-exception"],
  "shipment-viewer": ["shipment:read"],
};

export function hasPermission(user: CurrentUser, permission: Permission): boolean {
  return user.roles.some((role) => permissionsByRole[role].includes(permission));
}

export function getUserPermissions(user: CurrentUser): Permission[] {
  return [...new Set(user.roles.flatMap((role) => permissionsByRole[role]))];
}
