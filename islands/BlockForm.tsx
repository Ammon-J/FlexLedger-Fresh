import { useEffect, useState } from "preact/hooks";
import {
  enqueueOfflineWrite,
  getOfflineUserId,
  syncPendingWrites,
  type SyncResult,
} from "../lib/offline.ts";

export default function BlockForm() {
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function handleSync(event: Event) {
      const result = (event as CustomEvent<SyncResult>).detail;
      if (pendingId && result.synced.includes(pendingId)) {
        globalThis.location.assign("/dashboard");
      }
      const rejected = result.rejected.find((entry) => entry.id === pendingId);
      if (rejected) setError(rejected.message);
    }
    globalThis.addEventListener("flexledger:sync-result", handleSync);
    return () =>
      globalThis.removeEventListener("flexledger:sync-result", handleSync);
  }, [pendingId]);

  async function submit(event: Event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const userId = getOfflineUserId();
      if (!userId) {
        setError(
          "Sign in while online before saving entries for offline sync.",
        );
        return;
      }
      const form = event.currentTarget as HTMLFormElement;
      const write = await enqueueOfflineWrite(
        "/api/blocks",
        {
          ...Object.fromEntries(new FormData(form).entries()),
          clientUserId: userId,
        },
      );
      setPendingId(write.id);
      if (!globalThis.navigator.onLine) {
        globalThis.location.assign("/dashboard");
        return;
      }
      const result = await syncPendingWrites();
      if (result.synced.includes(write.id)) {
        globalThis.location.assign("/dashboard");
        return;
      }
      const pending = result.pending.find((entry) => entry.id === write.id);
      if (pending) {
        globalThis.location.assign("/dashboard");
        return;
      }
      const rejected = result.rejected.find((entry) => entry.id === write.id);
      if (rejected) {
        setError(rejected.message);
        return;
      }
      setError("The delivery block was not saved. Please try again.");
    } catch (cause) {
      console.error("Could not save delivery block offline:", cause);
      setError(
        "This entry could not be saved on this device. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form class="auth-form block-form" onSubmit={submit}>
      <label>
        Date<input name="date" type="date" required />
      </label>
      <div class="name-fields">
        <label>
          Start odometer<input
            name="startOdometer"
            type="number"
            min="0"
            step="1"
            required
          />
        </label>
        <label>
          End odometer<input
            name="endOdometer"
            type="number"
            min="0"
            step="1"
            required
          />
        </label>
      </div>
      <label>
        Earnings <span class="optional">(optional)</span>
        <input
          name="earnings"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
        />
      </label>
      <label>
        Route notes <span class="optional">(optional)</span>
        <textarea name="routeNotes" maxLength={1000} rows={3} />
      </label>
      <button class="primary-button" type="submit" disabled={saving}>
        {saving ? "Saving..." : "Save delivery block"}
      </button>
      {error && <p class="form-error" role="alert">{error}</p>}
    </form>
  );
}
