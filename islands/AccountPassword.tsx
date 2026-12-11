import { useState } from "preact/hooks";

interface ApiResult {
  message?: string;
}

export default function AccountPassword() {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function changePassword(event: Event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    const form = event.currentTarget as HTMLFormElement;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/user/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(data),
      });
      const result = await response.json() as ApiResult;
      if (!response.ok) {
        throw new Error(
          result.message ?? "Your password could not be updated.",
        );
      }
      form.reset();
      setMessage("Your password has been updated.");
    } catch (cause) {
      console.error("Could not update the account password:", cause);
      setError(
        cause instanceof Error
          ? cause.message
          : "Your password could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section class="account-panel account-narrow-panel">
      <form class="auth-form account-form" onSubmit={changePassword}>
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
          New password
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
          <span class="field-help">
            Use 8–128 characters and include at least one number.
          </span>
        </label>
        <label>
          Confirm new password
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        {message && <p class="form-message" role="status">{message}</p>}
        {error && <p class="form-error" role="alert">{error}</p>}
        <button class="primary-button" type="submit" disabled={saving}>
          {saving ? "Updating password..." : "Update password"}
        </button>
        <a class="secondary-button account-cancel" href="/account">Cancel</a>
      </form>
      <p class="account-note">
        Password changes require an internet connection.
      </p>
    </section>
  );
}
