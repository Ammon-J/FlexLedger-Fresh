import type { Document } from "mongodb";
import { define } from "../../utils.ts";
import { currentUser, json } from "../../lib/auth.ts";
import { getDatabase } from "../../lib/database.ts";
import {
  buildTaxExportCsv,
  type TaxExportBlock,
  type TaxExportExpense,
} from "../../lib/csvExport.ts";

type BlockDocument = Document & TaxExportBlock;
type ExpenseDocument = Document & TaxExportExpense;

function yearBoundary(year: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, 0, 1);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to export tax records." }, {
          status: 401,
        });
      }

      const yearParameter = new URL(ctx.req.url).searchParams.get("year") ??
        "2026";
      if (!/^\d{4}$/.test(yearParameter)) {
        return json({ message: "Enter a valid four-digit year." }, {
          status: 400,
        });
      }
      const year = Number(yearParameter);
      const dateRange = {
        $gte: yearBoundary(year),
        $lt: yearBoundary(year + 1),
      };
      const database = await getDatabase();
      const [blocks, expenses] = await Promise.all([
        database.collection<BlockDocument>("blocks").find({
          userId: user._id,
          date: dateRange,
        }).sort({ date: 1, _id: 1 }).toArray(),
        database.collection<ExpenseDocument>("maintenance").find({
          userId: user._id,
          date: dateRange,
        }).sort({ date: 1, _id: 1 }).toArray(),
      ]);
      const csv = buildTaxExportCsv({ blocks, expenses });
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            `attachment; filename="flexledger-tax-${year}.csv"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      console.error("Fresh tax export failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
