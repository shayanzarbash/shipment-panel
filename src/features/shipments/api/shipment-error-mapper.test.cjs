const assert = require("node:assert/strict");
const test = require("node:test");

const { ApiError } = require("../../../shared/api/api-error.ts");
const { ApplicationError } = require("../../../shared/errors/application-error.ts");
const {
  toShipmentApplicationError,
} = require("./shipment-error-mapper.ts");

test("error mapping preserves existing application errors", () => {
  const applicationError = new ApplicationError({
    code: "networkOffline",
    kind: "network",
    message: "Offline",
  });

  assert.equal(toShipmentApplicationError(applicationError), applicationError);
});

test("error mapping converts backend conflict codes to domain conflict errors", () => {
  const mapped = toShipmentApplicationError(
    new ApiError(409, [
      {
        code: "exception_already_resolved",
        message: "Already resolved",
      },
    ]),
  );

  assert.equal(mapped.code, "exceptionResolutionConflict");
  assert.equal(mapped.kind, "conflict");
  assert.equal(mapped.message, "Already resolved");
});

test("error mapping hides transport failures behind application errors", () => {
  const mapped = toShipmentApplicationError(new TypeError("fetch failed"));

  assert.equal(mapped.code, "requestFailed");
  assert.equal(mapped.kind, "network");
  assert.equal(mapped.message, "The shipment service is temporarily unavailable.");
});
