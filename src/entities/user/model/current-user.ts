export type UserRole =
  | "operations-user"
  | "operations-supervisor"
  | "shipment-viewer";

export type CurrentUser = {
  id: string;
  displayName: string;
  roles: Array<UserRole>;
};
