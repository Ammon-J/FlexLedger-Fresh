import { define } from "../../../utils.ts";
import { currentUser, json } from "../../../lib/auth.ts";
import { getDatabase } from "../../../lib/database.ts";
import { clearSessionCookie } from "../../../lib/session.ts";
import { clearJwtCookie } from "../../../lib/jwt.ts";

export const handler = define.handlers({
  async DELETE(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to delete your account." }, {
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
