const assert = require("node:assert/strict");
const test = require("node:test");

const {
  getUserPermissions,
  hasPermission,
} = require("./authorization.ts");

test("permission evaluation grants viewer read-only access", () => {
  const user = {
    id: "viewer",
    displayName: "Viewer",
    roles: ["shipment-viewer"],
  };

  assert.equal(hasPermission(user, "shipment:read"), true);
  assert.equal(hasPermission(user, "shipment:resolve-exception"), false);
  assert.equal(hasPermission(user, "shipment:bulk-select"), false);
});

test("permission evaluation merges permissions across multiple roles", () => {
  const user = {
    id: "hybrid",
    displayName: "Hybrid",
    roles: ["shipment-viewer", "operations-supervisor"],
  };

  assert.deepEqual(getUserPermissions(user).sort(), [
    "shipment:bulk-select",
    "shipment:read",
    "shipment:resolve-exception",
    "shipment:supervise",
  ]);
});
