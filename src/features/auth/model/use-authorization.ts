"use client";

import { useMemo } from "react";
import { useCurrentUser } from "./auth-provider";
import {
  getUserPermissions,
  hasPermission,
  type Permission,
} from "./authorization";

export function useAuthorization() {
  const currentUser = useCurrentUser();

  return useMemo(
    () => ({
      can: (permission: Permission) => hasPermission(currentUser, permission),
      permissions: getUserPermissions(currentUser),
    }),
    [currentUser],
  );
}
