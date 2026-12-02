import { define } from "../../../utils.ts";
import { currentUser, json, updateUserPassword } from "../../../lib/auth.ts";
import { requestBody } from "../../../lib/records.ts";

export const handler = define.handlers({
  async PUT(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to update your password." }, {
          status: 401,
        });
      }
      const body = await requestBody(ctx.req);
      if (!body) {
        return json({ message: "Send a valid JSON object." }, { status: 400 });
      }
      return await updateUserPassword(user._id, body);
    } catch (error) {
      console.error("Fresh password update failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
