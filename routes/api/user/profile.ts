import { define } from "../../../utils.ts";
import { currentUser, json, publicUser } from "../../../lib/auth.ts";
import { getDatabase } from "../../../lib/database.ts";
import { requestBody } from "../../../lib/records.ts";

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export const handler = define.handlers({
  async GET(ctx) {
    try {
      const user = await currentUser(ctx.req);
      return user
        ? json({ user: publicUser(user) })
        : json({ message: "Sign in to view your profile." }, { status: 401 });
    } catch (error) {
      console.error("Fresh profile request failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
  async PUT(ctx) {
    try {
      const user = await currentUser(ctx.req);
      if (!user) {
        return json({ message: "Sign in to update your profile." }, {
          status: 401,
        });
      }
      const body = await requestBody(ctx.req);
      if (!body) {
        return json({ message: "Send a valid JSON object." }, { status: 400 });
      }
      const fields: Record<string, string> = {};
      const unset: Record<string, ""> = {};
      for (const key of ["firstName", "lastName", "defaultVehicle"]) {
        if (!(key in body)) continue;
        const value = body[key];
        if (typeof value !== "string" || value.trim().length > 100) {
          return json({ message: `Enter a valid ${key}.` }, { status: 400 });
        }
        if (key !== "defaultVehicle" && !value.trim()) {
          return json({ message: `${key} cannot be empty.` }, { status: 400 });
        }
        if (key === "defaultVehicle" && !value.trim()) {
          unset[key] = "";
        } else {
          fields[key] = value.trim();
        }
      }
      if ("email" in body) {
        if (typeof body.email !== "string") {
          return json({ message: "Enter a valid email address." }, {
            status: 400,
          });
        }
        const email = body.email.trim().toLowerCase();
        if (!isValidEmail(email)) {
          return json({ message: "Enter a valid email address." }, {
            status: 400,
          });
        }
        fields.email = email;
      }
      if (!Object.keys(fields).length && !Object.keys(unset).length) {
        return json({ message: "Include profile fields to update." }, {
          status: 400,
        });
      }
      const update = {
        ...(Object.keys(fields).length ? { $set: fields } : {}),
        ...(Object.keys(unset).length ? { $unset: unset } : {}),
      };
      const database = await getDatabase();
      await database.collection("users").updateOne({ _id: user._id }, update);
      const updatedUser = await database.collection("users").findOne({
        _id: user._id,
      }, { projection: { passwordHash: 0 } });
      if (!updatedUser) {
        return json({ message: "Account not found." }, { status: 404 });
      }
      return json({ user: publicUser(updatedUser) });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return json({ message: "An account with this email already exists." }, {
          status: 409,
        });
      }
      console.error("Fresh profile update failed:", error);
      return json({ message: "An unexpected server error occurred." }, {
        status: 500,
      });
    }
  },
});
