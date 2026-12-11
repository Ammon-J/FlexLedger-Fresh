import { useEffect, useState } from "preact/hooks";

interface Profile {
  firstName: string;
  lastName: string;
  email: string;
  defaultVehicle: string;
}

interface ApiResult {
  user?: Partial<Profile>;
  message?: string;
}

const emptyProfile: Profile = {
  firstName: "",
  lastName: "",
  email: "",
  defaultVehicle: "",
};

export default function AccountProfile() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/user/profile", { credentials: "same-origin" })
      .then(async (response) => {
        const result = await response.json() as ApiResult;
        if (!response.ok) {
          if (response.status === 401 && active) setRequiresSignIn(true);
          throw new Error(result.message ?? "Could not load your profile.");
        }
        if (active && result.user) {
          setProfile({
            firstName: result.user.firstName ?? "",
            lastName: result.user.lastName ?? "",
            email: result.user.email ?? "",
            defaultVehicle: result.user.defaultVehicle ?? "",
          });
        }
      })
      .catch((cause: unknown) => {
        console.error("Could not load the account profile:", cause);
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your profile.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: Event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(profile),
      });
      const result = await response.json() as ApiResult;
      if (!response.ok || !result.user) {
        throw new Error(result.message ?? "Your profile could not be saved.");
      }
      setProfile({
        firstName: result.user.firstName ?? "",
        lastName: result.user.lastName ?? "",
        email: result.user.email ?? "",
        defaultVehicle: result.user.defaultVehicle ?? "",
      });
      setMessage("Your profile has been saved.");
    } catch (cause) {
      console.error("Could not save the account profile:", cause);
      setError(
        cause instanceof Error
          ? cause.message
          : "Your profile could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function logOut() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) {
        throw new Error("Could not sign out. Please try again.");
      }
      globalThis.location.assign("/");
    } catch (cause) {
      console.error("Could not sign out:", cause);
      setError(cause instanceof Error ? cause.message : "Could not sign out.");
    }
  }

  if (loading) {
    return <p class="account-loading" role="status">Loading your account…</p>;
  }
  if (error && !profile.email) {
    return (
      <div class="account-message account-error" role="alert">
        <p>{error}</p>
        {requiresSignIn && (
          <a class="secondary-button" href="/login">Sign in</a>
        )}
      </div>
    );
  }

  return (
    <div class="account-layout">
      <section class="account-panel">
        <div class="account-identity">
          <span class="account-avatar" aria-hidden="true">♙</span>
          <div>
            <h2>Your driver account</h2>
            <p>Signed in on this device</p>
          </div>
        </div>
        <form class="auth-form account-form" onSubmit={saveProfile}>
          <div class="name-fields">
            <label>
              First name
              <input
                name="firstName"
                autoComplete="given-name"
                maxLength={100}
                required
                value={profile.firstName}
                onInput={(event) =>
                  setProfile({
                    ...profile,
                    firstName: event.currentTarget.value,
                  })}
              />
            </label>
            <label>
              Last name
              <input
                name="lastName"
                autoComplete="family-name"
                maxLength={100}
                required
                value={profile.lastName}
                onInput={(event) =>
                  setProfile({
                    ...profile,
                    lastName: event.currentTarget.value,
                  })}
              />
            </label>
          </div>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={profile.email}
              onInput={(event) =>
                setProfile({ ...profile, email: event.currentTarget.value })}
            />
          </label>
          <label>
            Cars <span class="optional">(optional)</span>
            <textarea
              name="defaultVehicle"
              maxLength={100}
              rows={2}
              placeholder="Add your default vehicle"
              value={profile.defaultVehicle}
              onInput={(event) =>
                setProfile({
                  ...profile,
                  defaultVehicle: event.currentTarget.value,
                })}
            />
            <span class="field-help">
              Your default vehicle is used as context for your ledger. Leave
              blank if you don’t have one.
            </span>
          </label>
          <button class="primary-button" type="submit" disabled={saving}>
            {saving ? "Saving profile..." : "Save profile"}
          </button>
          {message && <p class="form-message" role="status">{message}</p>}
          {error && <p class="form-error" role="alert">{error}</p>}
        </form>
      </section>

      <section class="account-panel account-settings">
        <h2>Account</h2>
        <a class="account-action" href="/account/password">
          <span>Change password</span>
          <span aria-hidden="true">›</span>
        </a>
        <button class="account-action" type="button" onClick={logOut}>
          <span>Log out</span>
          <span aria-hidden="true">›</span>
        </button>
        <a class="account-action account-danger-link" href="/account/delete">
          <span>
            Permanently delete account
            <small>Remove your account and all ledger data.</small>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      </section>
    </div>
  );
}
