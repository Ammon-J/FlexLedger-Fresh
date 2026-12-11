import { ObjectId } from "mongodb";
import { define } from "../../../utils.ts";
import { currentUser, json } from "../../../lib/auth.ts";
import { getDatabase } from "../../../lib/database.ts";
import { normalizeMaintenance, requestBody } from "../../../lib/records.ts";

const editableFields = ["date", "type", "cost", "odometer", "notes"];

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to view this maintenance record." }, {
          status: 401,
        });
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Maintenance record not found." }, {
          status: 404,
        });
      }
      const database = await getDatabase();
      const maintenance = await database.collection("maintenance").findOne({
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      });
      return maintenance
        ? json({ maintenance })
        : json({ message: "Maintenance record not found." }, {
          status: 404,
        });
    } catch (error) {
      console.error("Fresh maintenance detail request failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async PUT(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to manage maintenance records." }, {
          status: 401,
        });
      }
      const body = await requestBody(ctx.req);
      if (!body) {
        return json({ message: "Send a valid JSON object." }, { status: 400 });
      }
      if (!editableFields.some((field) => field in body)) {
        return json({
          message: "Include at least one maintenance field to update.",
        }, { status: 400 });
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Maintenance record not found." }, {
          status: 404,
        });
      }
      const database = await getDatabase();
      const collection = database.collection("maintenance");
      const filter = {
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      };
      const existing = await collection.findOne(filter);
      if (!existing) {
        return json({ message: "Maintenance record not found." }, {
          status: 404,
        });
      }
      const fields = normalizeMaintenance(body, existing);
      if (!fields) {
        return json({
          message: "Enter a valid date, maintenance type, and cost.",
        }, { status: 400 });
      }
      const unset: Record<string, ""> = {};
      if (body.cost === "") unset.cost = "";
      if (body.odometer === "") unset.odometer = "";
      if (body.notes === "") unset.notes = "";
      await collection.updateOne(filter, {
        $set: fields,
        ...(Object.keys(unset).length ? { $unset: unset } : {}),
      });
      const maintenance = await collection.findOne(filter);
      return json({ maintenance });
    } catch (error) {
      console.error("Fresh maintenance update failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async DELETE(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to manage maintenance records." }, {
          status: 401,
        });
      }
      if (!ObjectId.isValid(ctx.params.id)) {
        return json({ message: "Maintenance record not found." }, {
          status: 404,
        });
      }
      const database = await getDatabase();
      const result = await database.collection("maintenance").deleteOne({
        _id: new ObjectId(ctx.params.id),
        userId: user._id,
      });
      return result.deletedCount
        ? json({ message: "Maintenance record deleted." })
        : json({ message: "Maintenance record not found." }, { status: 404 });
    } catch (error) {
      console.error("Fresh maintenance deletion failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
