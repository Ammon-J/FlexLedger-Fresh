export type TaxExportBlock = {
  date: Date | string;
  milesDriven: number;
  earnings?: number;
  routeNotes?: string;
};

export type TaxExportExpense = {
  date: Date | string;
  type: string;
  cost: number;
  notes?: string;
};

export type TaxExportRecords = {
  blocks: readonly TaxExportBlock[];
  expenses: readonly TaxExportExpense[];
};

const header = [
  "Record Type",
  "Date",
  "Miles Driven",
  "Mileage Rate (USD)",
  "Estimated Mileage Deduction (USD)",
  "Pay (USD)",
  "Fuel/Expense Cost (USD)",
  "Notes/Category",
];

export function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  const safeText = typeof value === "string" && /^[=+\-@\t\r]/.test(value)
    ? `'${text}`
    : text;
  return /[",\r\n]/.test(safeText)
    ? `"${safeText.replace(/"/g, '""')}"`
    : safeText;
}

export function getBusinessMileageRate(isoDate: string): number {
  if (isoDate >= "2026-01-01" && isoDate <= "2026-06-30") return 0.725;
  if (isoDate >= "2026-07-01" && isoDate <= "2026-12-31") return 0.76;
  return 0;
}

function dateString(date: Date | string): string {
  return date instanceof Date ? date.toISOString().slice(0, 10) : date;
}

function csvRow(values: readonly (string | number | null | undefined)[]) {
  return values.map(escapeCsv).join(",");
}

export function buildTaxExportCsv(records: TaxExportRecords): string {
  const rows = [
    ...records.blocks.map((block) => {
      const date = dateString(block.date);
      const rate = getBusinessMileageRate(date);
      return {
        date,
        row: csvRow([
          "Delivery Block",
          date,
          block.milesDriven,
          rate || "",
          rate ? (block.milesDriven * rate).toFixed(2) : "",
          block.earnings?.toFixed(2),
          "",
          block.routeNotes,
        ]),
      };
    }),
    ...records.expenses.map((expense) => {
      const date = dateString(expense.date);
      return {
        date,
        row: csvRow([
          "Expense",
          date,
          "",
          "",
          "",
          "",
          expense.cost.toFixed(2),
          expense.notes ? `${expense.type}: ${expense.notes}` : expense.type,
        ]),
      };
    }),
  ];

  rows.sort((left, right) => {
    if (left.date !== right.date) return left.date < right.date ? -1 : 1;
    return left.row < right.row ? -1 : left.row > right.row ? 1 : 0;
  });
  return [csvRow(header), ...rows.map(({ row }) => row)].join("\r\n");
}
