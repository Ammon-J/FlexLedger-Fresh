import { assertEquals } from "jsr:@std/assert@^1";
import {
  buildTaxExportCsv,
  escapeCsv,
  getBusinessMileageRate,
} from "./csvExport.ts";

Deno.test("escapeCsv quotes commas, quotes, and line breaks", () => {
  assertEquals(escapeCsv("one,two"), '"one,two"');
  assertEquals(escapeCsv('say "hello"'), '"say ""hello"""');
  assertEquals(escapeCsv("first\r\nsecond"), '"first\r\nsecond"');
});

Deno.test("escapeCsv handles empty values and neutralizes formula prefixes", () => {
  assertEquals(escapeCsv(null), "");
  assertEquals(escapeCsv(undefined), "");
  for (const prefix of ["=", "+", "-", "@", "\t"]) {
    assertEquals(escapeCsv(`${prefix}value`), `'${prefix}value`);
  }
  assertEquals(escapeCsv("\rvalue"), `"'\rvalue"`);
});

Deno.test("getBusinessMileageRate uses both 2026 rate boundaries", () => {
  assertEquals(getBusinessMileageRate("2026-06-30"), 0.725);
  assertEquals(getBusinessMileageRate("2026-07-01"), 0.76);
});

Deno.test("buildTaxExportCsv includes a header and sorts dates ascending", () => {
  const csv = buildTaxExportCsv({
    blocks: [{
      date: "2026-07-01",
      milesDriven: 10,
      earnings: 42,
      routeNotes: "Evening route",
    }, {
      date: "2026-06-30",
      milesDriven: 20,
      earnings: 50,
    }],
    expenses: [{
      date: "2026-06-29",
      type: "Fuel",
      cost: 15.5,
      notes: "Station",
    }],
  });

  const rows = csv.split("\r\n");
  assertEquals(
    rows[0],
    "Record Type,Date,Miles Driven,Mileage Rate (USD),Estimated Mileage Deduction (USD),Pay (USD),Fuel/Expense Cost (USD),Notes/Category",
  );
  assertEquals(rows[1], "Expense,2026-06-29,,,,,15.50,Fuel: Station");
  assertEquals(rows[2], "Delivery Block,2026-06-30,20,0.725,14.50,50.00,,");
  assertEquals(
    rows[3],
    "Delivery Block,2026-07-01,10,0.76,7.60,42.00,,Evening route",
  );
});

Deno.test("buildTaxExportCsv returns only the header for empty input", () => {
  assertEquals(
    buildTaxExportCsv({ blocks: [], expenses: [] }),
    "Record Type,Date,Miles Driven,Mileage Rate (USD),Estimated Mileage Deduction (USD),Pay (USD),Fuel/Expense Cost (USD),Notes/Category",
  );
});
