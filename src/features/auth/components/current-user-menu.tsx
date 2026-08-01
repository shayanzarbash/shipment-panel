"use client";

import { useAuth } from "../model/auth-provider";
import { mockUsers } from "../model/mock-users";
import { useTranslations } from "@/src/i18n";

export function CurrentUserMenu() {
  const t = useTranslations();
  const { currentUser, setMockCurrentUser } = useAuth();

  return (
    <label className="flex items-center gap-2 rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 py-2">
      <span className="text-[#5b6675]">{t("auth.user")}</span>
      <select
        aria-label={t("auth.user")}
        className="bg-transparent text-sm font-medium text-[#17202a] outline-none"
        onChange={(event) => setMockCurrentUser(event.target.value)}
        value={currentUser.id}
      >
        {mockUsers.map((user) => (
          <option key={user.id} value={user.id}>
            {user.displayName} - {formatRoles(user.roles)}
          </option>
        ))}
      </select>
    </label>
  );
}

function formatRoles(roles: string[]): string {
  return roles.join(", ");
}
