import { define } from "../../utils.ts";
import { currentUser, json } from "../../lib/auth.ts";
import { getDatabase } from "../../lib/database.ts";
import { normalizeMaintenance, requestBody } from "../../lib/records.ts";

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
        createdAt: new Date(),
      };
      const result = await database.collection("maintenance").insertOne(
        record,
      );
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
