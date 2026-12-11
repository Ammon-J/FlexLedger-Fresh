import { define } from "../../../utils.ts";
import { currentUser, json, verifyUserPassword } from "../../../lib/auth.ts";
import { getDatabase } from "../../../lib/database.ts";
import { clearSessionCookie } from "../../../lib/session.ts";
import { clearJwtCookie } from "../../../lib/jwt.ts";
import { requestBody } from "../../../lib/records.ts";

export const handler = define.handlers({
  async DELETE(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to delete your account." }, {
          status: 401,
        });
      }
      const body = await requestBody(ctx.req);
      if (!body) {
        return json({ message: "Send a valid JSON object." }, { status: 400 });
      }
      if (body.confirmation !== "DELETE") {
        return json({ message: "Type DELETE to confirm account removal." }, {
          status: 400,
        });
      }
      if (
        typeof body.currentPassword !== "string" ||
        !body.currentPassword
      ) {
        return json({ message: "Enter your current password." }, {
          status: 400,
        });
      }
      if (!(await verifyUserPassword(user._id, body.currentPassword))) {
        return json({ message: "Current password is incorrect." }, {
          status: 401,
        });
      }
      const database = await getDatabase();
      await Promise.all([
        database.collection("blocks").deleteMany({ userId: user._id }),
        database.collection("maintenance").deleteMany({ userId: user._id }),
        database.collection("sessions").deleteMany({ userId: user._id }),
      ]);
      const result = await database.collection("users").deleteOne({
        _id: user._id,
      });
      if (!result.deletedCount) {
        return json({ message: "Account not found." }, { status: 404 });
      }
      const headers = new Headers();
      headers.append("Set-Cookie", clearSessionCookie());
      headers.append("Set-Cookie", clearJwtCookie());
      return json({ message: "Account deleted successfully." }, { headers });
    } catch (error) {
      console.error("Fresh account deletion failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
