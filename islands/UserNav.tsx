import { useEffect, useState } from "preact/hooks";
import {
  OFFLINE_PAGES_READY_KEY,
  OFFLINE_USER_ID_KEY,
} from "../lib/offline.ts";

interface User {
  firstName?: string;
}

export default function UserNav() {
  const [user, setUser] = useState<User | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (response) => {
        if (response.status === 401) {
          setUser(null);
          return;
        }
        if (!response.ok) {
          throw new Error(`Current-user request failed: ${response.status}`);
        }
        const result = await response.json() as { user?: User };
        setUser(result.user ?? null);
      })
      .catch((error) => {
        console.error("Could not load the current user:", error);
      });
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) {
        throw new Error("Logout request failed.");
      }
      globalThis.localStorage.removeItem(OFFLINE_USER_ID_KEY);
      globalThis.localStorage.removeItem(OFFLINE_PAGES_READY_KEY);
      globalThis.dispatchEvent(new Event("flexledger:account-ready"));
      globalThis.location.assign("/");
    } catch (error) {
      console.error("Logout failed:", error);
      setLoggingOut(false);
    }
  }

  return (
    <nav class="desktop-nav">
      <a class="active dashboard-link" href="/dashboard">Dashboard</a>
      {user
        ? (
          <button
            class="logout-button"
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        )
        : (
          <>
            <a class="nav-cta" href="/signup">Create account</a>
            <a class="logout-button" href="/login">Login</a>
          </>
        )}
    </nav>
  );
}
