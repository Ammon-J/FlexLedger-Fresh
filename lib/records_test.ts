import { assertEquals } from "jsr:@std/assert@^1";
import {
  isValidClientMutationId,
  normalizeBlock,
  normalizeMaintenance,
} from "./records.ts";

Deno.test("client mutation IDs must be version 4 UUIDs", () => {
  assertEquals(
    isValidClientMutationId("b51a90ee-cc8b-4e88-9a9e-c6e9a1f3aadc"),
    true,
  );
  assertEquals(
    isValidClientMutationId("b51a90ee-cc8b-4e88-9a9e-not-a-uuid"),
    false,
  );
});

Deno.test("delivery blocks calculate milesDriven and normalize optional fields", () => {
  const block = normalizeBlock({
    date: "2026-10-08",
    startOdometer: 41250,
    endOdometer: 41318.5,
    earnings: "92.50",
    routeNotes: "  Evening route.  ",
  });

  assertEquals(block?.date.toISOString(), "2026-10-08T00:00:00.000Z");
  assertEquals(block?.milesDriven, 68.5);
  assertEquals(block?.earnings, 92.5);
  assertEquals(block?.routeNotes, "Evening route.");
});

Deno.test("delivery blocks allow equal start and end odometers", () => {
  const block = normalizeBlock({
    date: "2026-10-08",
    startOdometer: 500,
    endOdometer: 500,
  });

  assertEquals(block?.milesDriven, 0);
});

Deno.test("delivery blocks reject invalid odometers, earnings, and long notes", () => {
  const base = {
    date: "2026-10-08",
    startOdometer: 500,
    endOdometer: 525,
  };

  assertEquals(normalizeBlock({ ...base, endOdometer: 499 }), null);
  assertEquals(normalizeBlock({ ...base, startOdometer: -1 }), null);
  assertEquals(normalizeBlock({ ...base, earnings: -5 }), null);
  assertEquals(normalizeBlock({ ...base, earnings: 10.123 }), null);
  assertEquals(normalizeBlock({ ...base, routeNotes: "a".repeat(1001) }), null);
});

Deno.test("maintenance records require a non-negative two-decimal cost", () => {
  const record = {
    date: "2026-10-08",
    type: "Oil change",
  };

  assertEquals(normalizeMaintenance(record), null);
  assertEquals(normalizeMaintenance({ ...record, cost: -1 }), null);
  assertEquals(normalizeMaintenance({ ...record, cost: 1.234 }), null);
  assertEquals(normalizeMaintenance({ ...record, type: "   " }), null);
  assertEquals(normalizeMaintenance({ ...record, date: "not-a-date" }), null);
  assertEquals(
    normalizeMaintenance({ ...record, cost: 20, notes: "a".repeat(1001) }),
    null,
  );
});

Deno.test("maintenance records normalize the service date, type, and cost", () => {
  const maintenance = normalizeMaintenance({
    date: "2026-10-08",
    type: "  Oil change  ",
    cost: "49.99",
    notes: "  Replaced oil and filter.  ",
  });

  assertEquals(maintenance?.date.toISOString(), "2026-10-08T00:00:00.000Z");
  assertEquals(maintenance?.type, "Oil change");
  assertEquals(maintenance?.cost, 49.99);
  assertEquals(maintenance?.notes, "Replaced oil and filter.");
});
