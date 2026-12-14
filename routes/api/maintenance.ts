import { define } from "../../utils.ts";
import { currentUser, json } from "../../lib/auth.ts";
import { getDatabase } from "../../lib/database.ts";
import {
  isValidClientMutationId,
  normalizeMaintenance,
  requestBody,
} from "../../lib/records.ts";

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to view maintenance records." }, {
          status: 401,
        });
      }
      const database = await getDatabase();
      const records = await database.collection("maintenance").find({
        userId: user._id,
      }).sort({ date: -1 }).toArray();
      return json({ maintenance: records });
    } catch (error) {
      console.error("Fresh maintenance request failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async POST(ctx) {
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
      if (
        body.clientUserId !== undefined &&
        body.clientUserId !== user._id.toString()
      ) {
        return json({
          message: "Sign in to the account that created this offline entry.",
        }, { status: 403 });
      }
      const mutationId = body.clientMutationId;
      if (mutationId !== undefined && !isValidClientMutationId(mutationId)) {
        return json({ message: "Send a valid client mutation ID." }, {
          status: 400,
        });
      }
      const fields = normalizeMaintenance(body);
      if (!fields) {
        return json({
          message: "Enter a valid date and maintenance type.",
        }, { status: 400 });
      }
      const database = await getDatabase();
      const record = {
        userId: user._id,
        ...fields,
        ...(typeof mutationId === "string"
          ? { clientMutationId: mutationId }
          : {}),
        createdAt: new Date(),
      };
      const collection = database.collection("maintenance");
      if (typeof mutationId === "string") {
        const filter = { userId: record.userId, clientMutationId: mutationId };
        try {
          const result = await collection.updateOne(
            filter,
            { $setOnInsert: record },
            { upsert: true },
          );
          const savedRecord = await collection.findOne(filter);
          if (!savedRecord) {
            throw new Error("Saved maintenance record was not found.");
          }
          return json({ maintenance: savedRecord }, {
            status: result.upsertedCount ? 201 : 200,
          });
        } catch (error) {
          if (
            typeof error === "object" && error !== null && "code" in error &&
            error.code === 11000
          ) {
            const existing = await collection.findOne(filter);
            if (existing) {
              return json({ maintenance: existing }, { status: 200 });
            }
          }
          throw error;
        }
      }
      const result = await collection.insertOne(record);
      return json({ maintenance: { ...record, _id: result.insertedId } }, {
        status: 201,
      });
    } catch (error) {
      console.error("Fresh maintenance creation failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
