import { normalizeMaintenance } from "./records.ts";

Deno.test("maintenance records require a non-negative two-decimal cost", () => {
  const record = {
    date: "2026-10-08",
    type: "Oil change",
  };
  if (normalizeMaintenance(record) !== null) {
    throw new Error("A missing maintenance cost should be rejected.");
  }
  if (normalizeMaintenance({ ...record, cost: -1 }) !== null) {
    throw new Error("A negative maintenance cost should be rejected.");
  }
  if (normalizeMaintenance({ ...record, cost: 1.234 }) !== null) {
    throw new Error(
      "A maintenance cost with more than two decimals should be rejected.",
    );
  }
});

Deno.test("maintenance records normalize the service date, type, and cost", () => {
  const maintenance = normalizeMaintenance({
    date: "2026-10-08",
    type: "  Oil change  ",
    cost: "49.99",
    notes: "  Replaced oil and filter.  ",
  });
  if (
    !maintenance || maintenance.date.toISOString() !==
      "2026-10-08T00:00:00.000Z" ||
    maintenance.type !== "Oil change" || maintenance.cost !== 49.99 ||
    maintenance.notes !== "Replaced oil and filter."
  ) {
    throw new Error("Maintenance fields should be validated and normalized.");
  }
});
