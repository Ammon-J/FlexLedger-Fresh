import { useState } from "preact/hooks";
import {
  OFFLINE_PAGES_READY_KEY,
  OFFLINE_USER_ID_KEY,
} from "../lib/offline.ts";

interface ApiResult {
  message?: string;
}

export default function AccountDelete() {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function deleteAccount(event: Event) {
    event.preventDefault();
    setError("");
    setDeleting(true);
    const form = event.currentTarget as HTMLFormElement;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/user/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(data),
      });
      const result = await response.json() as ApiResult;
      if (!response.ok) {
        throw new Error(result.message ?? "Your account could not be deleted.");
      }
      globalThis.localStorage.removeItem(OFFLINE_USER_ID_KEY);
      globalThis.localStorage.removeItem(OFFLINE_PAGES_READY_KEY);
      globalThis.dispatchEvent(new Event("flexledger:account-ready"));
      globalThis.location.assign("/");
    } catch (cause) {
      console.error("Could not delete the account:", cause);
      setError(
        cause instanceof Error
          ? cause.message
          : "Your account could not be deleted.",
      );
      setDeleting(false);
    }
  }

  return (
    <div class="account-layout account-delete-layout">
      <section class="account-panel account-delete-panel">
        <span class="account-warning-icon" aria-hidden="true">△</span>
        <h1>Permanently delete your account?</h1>
        <p class="account-lead">
          This is different from deleting a single block. Your FlexLedger
          account and all associated ledger data will be removed.
        </p>
        <div class="account-deletion-list">
          <h2>What will be deleted</h2>
          <ul>
            <li>All delivery blocks, mileage, and earnings</li>
            <li>All vehicle expenses</li>
            <li>Your vehicle and account information</li>
            <li>All active sessions</li>
          </ul>
        </div>
        <p class="account-permanent-warning">
          This action is permanent. You won’t be able to recover your account or
          records.
        </p>
        <form class="auth-form account-form" onSubmit={deleteAccount}>
          <label>
            Current password
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            Type DELETE to confirm
            <input
              name="confirmation"
              required
              pattern="DELETE"
              title="Type DELETE in capital letters to confirm."
            />
          </label>
          {error && <p class="form-error" role="alert">{error}</p>}
          <a class="secondary-button account-cancel" href="/account">
            Keep my account
          </a>
          <button class="danger-solid-button" type="submit" disabled={deleting}>
            {deleting ? "Deleting account..." : "Permanently delete account"}
          </button>
        </form>
        <p class="account-note">
          An internet connection is required to delete your account and its
          associated data.
        </p>
      </section>
    </div>
  );
}
