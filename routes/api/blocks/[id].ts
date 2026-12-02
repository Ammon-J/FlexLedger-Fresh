import { ObjectId } from "mongodb";
import { define } from "../../../utils.ts";
import { currentUser, json } from "../../../lib/auth.ts";
import { getDatabase } from "../../../lib/database.ts";
import { normalizeBlock, requestBody } from "../../../lib/records.ts";

const editableFields = [
  "date",
  "startOdometer",
  "endOdometer",
  "earnings",
  "routeNotes",
];

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to view this block." }, {
          status: 401,
        });
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Delivery block not found." }, { status: 404 });
      }
      const database = await getDatabase();
      const block = await database.collection("blocks").findOne({
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      });
      return block
        ? json({ block })
        : json({ message: "Delivery block not found." }, { status: 404 });
    } catch (error) {
      console.error("Fresh block detail request failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async PUT(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to manage blocks." }, { status: 401 });
      }
      const body = await requestBody(ctx.req);
      if (!body) {
        return json({ message: "Send a valid JSON object." }, { status: 400 });
      }
      if (!editableFields.some((field) => field in body)) {
        return json(
          { message: "Include at least one block field to update." },
          {
            status: 400,
          },
        );
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Delivery block not found." }, { status: 404 });
      }
      const database = await getDatabase();
      const collection = database.collection("blocks");
      const filter = {
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      };
      const existing = await collection.findOne(filter);
      if (!existing) {
        return json({ message: "Delivery block not found." }, { status: 404 });
      }
      const fields = normalizeBlock(body, existing);
      if (!fields) {
        return json({ message: "Enter a valid date, mileage, and earnings." }, {
          status: 400,
        });
      }
      const unset: Record<string, ""> = {};
      if (body.earnings === "") unset.earnings = "";
      if (body.routeNotes === "") unset.routeNotes = "";
      await collection.updateOne(filter, {
        $set: fields,
        ...(Object.keys(unset).length ? { $unset: unset } : {}),
      });
      const block = await collection.findOne(filter);
      return json({ block });
    } catch (error) {
      console.error("Fresh block update failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async DELETE(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to manage blocks." }, { status: 401 });
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Delivery block not found." }, { status: 404 });
      }
      const database = await getDatabase();
      const result = await database.collection("blocks").deleteOne({
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      });
      return result.deletedCount
        ? json({ message: "Delivery block deleted." })
        : json({ message: "Delivery block not found." }, { status: 404 });
    } catch (error) {
      console.error("Fresh block deletion failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
