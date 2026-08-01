import type { CurrentUser } from "@/src/entities/user";

export const mockUsers: CurrentUser[] = [
  {
    id: "usr-ops-supervisor",
    displayName: "Mina Rahimi",
    roles: ["operations-supervisor"],
  },
  {
    id: "usr-ops-user",
    displayName: "Owen Carter",
    roles: ["operations-user"],
  },
  {
    id: "usr-shipment-viewer",
    displayName: "Samira Lee",
    roles: ["shipment-viewer"],
  },
];

export const defaultMockUser = mockUsers[0]!;

export function getMockUserById(userId: string): CurrentUser | undefined {
  return mockUsers.find((user) => user.id === userId);
}
