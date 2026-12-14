import { ObjectId } from "mongodb";
import { define } from "../../utils.ts";
import { currentUser, json } from "../../lib/auth.ts";
import { getDatabase } from "../../lib/database.ts";
import {
  isValidClientMutationId,
  normalizeBlock,
  requestBody,
} from "../../lib/records.ts";

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to view this page." }, { status: 401 });
      }
      const database = await getDatabase();
      const blocks = await database.collection("blocks").find({
        userId: user._id,
      }).sort({ date: -1 }).toArray();
      return json({ blocks });
    } catch (error) {
      console.error("Fresh blocks request failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async POST(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to manage blocks." }, { status: 401 });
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
      const fields = normalizeBlock(body);
      if (!fields) {
        return json({ message: "Enter a valid date and odometer range." }, {
          status: 400,
        });
      }
      const database = await getDatabase();
      const block = {
        userId: user._id as ObjectId,
        ...fields,
        ...(typeof mutationId === "string"
          ? { clientMutationId: mutationId }
          : {}),
        createdAt: new Date(),
        ...(typeof user.defaultVehicle === "string" && user.defaultVehicle
          ? { vehicle: user.defaultVehicle }
          : {}),
      };
      const collection = database.collection("blocks");
      if (typeof mutationId === "string") {
        const filter = { userId: block.userId, clientMutationId: mutationId };
        try {
          const result = await collection.updateOne(
            filter,
            { $setOnInsert: block },
            { upsert: true },
          );
          const savedBlock = await collection.findOne(filter);
          if (!savedBlock) {
            throw new Error("Saved delivery block was not found.");
          }
          return json({ block: savedBlock }, {
            status: result.upsertedCount ? 201 : 200,
          });
        } catch (error) {
          if (
            typeof error === "object" && error !== null && "code" in error &&
            error.code === 11000
          ) {
            const existing = await collection.findOne(filter);
            if (existing) return json({ block: existing }, { status: 200 });
          }
          throw error;
        }
      }
      const result = await collection.insertOne(block);
      return json({ block: { ...block, _id: result.insertedId } }, {
        status: 201,
      });
    } catch (error) {
      console.error("Fresh block creation failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
