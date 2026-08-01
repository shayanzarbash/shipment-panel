const assert = require("node:assert/strict");
const test = require("node:test");

const {
  getValuesFromSearchParams,
  toFilterQueryString,
} = require("./shipment-filter-query.ts");

test("filter query generation preserves unrelated selection state", () => {
  const current = new URLSearchParams(
    "shipmentId=shp-000123&status=delayed&search=old",
  );
  const queryString = toFilterQueryString(
    {
      status: "exception",
      port: " USNYC ",
      voyage: "",
      exception: "open",
      search: " ACME ",
    },
    current,
  );
  const next = new URLSearchParams(queryString);

  assert.equal(next.get("shipmentId"), "shp-000123");
  assert.equal(next.get("status"), "exception");
  assert.equal(next.get("port"), "USNYC");
  assert.equal(next.get("exception"), "open");
  assert.equal(next.get("search"), "ACME");
  assert.equal(next.has("voyage"), false);
});

test("filter query parsing normalizes control characters and length", () => {
  const current = new URLSearchParams();
  current.set("search", `\u0000${"x".repeat(120)}`);

  const values = getValuesFromSearchParams(current);

  assert.equal(values.search.length, 80);
  assert.equal(values.search.includes("\u0000"), false);
});
