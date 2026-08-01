"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CurrentUser } from "@/src/entities/user";
import { sanitizeIdentifier } from "@/src/shared/security";
import { defaultMockUser, getMockUserById } from "./mock-users";

// Mock UX preference only. Production auth must keep tokens out of JavaScript.
const currentUserStorageKey = "shipment-ops.current-user-id";

interface AuthContextValue {
  currentUser: CurrentUser;
  setMockCurrentUser: (userId: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<CurrentUser>(() => {
    if (typeof window === "undefined") return defaultMockUser;

    const storedUserId = sanitizeIdentifier(
      window.localStorage.getItem(currentUserStorageKey),
    );

    return storedUserId ? getMockUserById(storedUserId) ?? defaultMockUser : defaultMockUser;
  });

  const setMockCurrentUser = useCallback((userId: string) => {
    const safeUserId = sanitizeIdentifier(userId);
    const nextUser = safeUserId ? getMockUserById(safeUserId) : undefined;

    if (!nextUser) return;

    window.localStorage.setItem(currentUserStorageKey, nextUser.id);
    setCurrentUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      setMockCurrentUser,
    }),
    [currentUser, setMockCurrentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCurrentUser(): CurrentUser {
  return useAuth().currentUser;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
