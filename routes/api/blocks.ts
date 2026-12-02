import { ObjectId } from "mongodb";
import { define } from "../../utils.ts";
import { currentUser, json } from "../../lib/auth.ts";
import { getDatabase } from "../../lib/database.ts";
import { normalizeBlock, requestBody } from "../../lib/records.ts";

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
        createdAt: new Date(),
        ...(typeof user.defaultVehicle === "string" && user.defaultVehicle
          ? { vehicle: user.defaultVehicle }
          : {}),
      };
      const result = await database.collection("blocks").insertOne(block);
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
