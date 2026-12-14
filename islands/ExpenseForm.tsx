import { useEffect, useState } from "preact/hooks";
import {
  enqueueOfflineWrite,
  getOfflineUserId,
  syncPendingWrites,
  type SyncResult,
} from "../lib/offline.ts";

export default function ExpenseForm() {
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function handleSync(event: Event) {
      const result = (event as CustomEvent<SyncResult>).detail;
      if (pendingId && result.synced.includes(pendingId)) {
        globalThis.location.assign("/expenses");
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
        "/api/maintenance",
        {
          ...Object.fromEntries(new FormData(form).entries()),
          clientUserId: userId,
        },
      );
      setPendingId(write.id);
      if (!globalThis.navigator.onLine) {
        globalThis.location.assign("/expenses");
        return;
      }
      const result = await syncPendingWrites();
      if (result.synced.includes(write.id)) {
        globalThis.location.assign("/expenses");
        return;
      }
      const pending = result.pending.find((entry) => entry.id === write.id);
      if (pending) {
        globalThis.location.assign("/expenses");
        return;
      }
      const rejected = result.rejected.find((entry) => entry.id === write.id);
      if (rejected) {
        setError(rejected.message);
        return;
      }
      setError("The maintenance log was not saved. Please try again.");
    } catch (cause) {
      console.error("Could not save maintenance log offline:", cause);
      setError(
        "This entry could not be saved on this device. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form class="auth-form expense-form" onSubmit={submit}>
      <label>
        Service date<input name="date" type="date" required />
      </label>
      <label>
        Replaced or repaired<input
          name="type"
          type="text"
          maxLength={100}
          placeholder="e.g. Oil change, new tires"
          required
        />
      </label>
      <label>
        Total cost
        <span class="expense-input-wrap">
          <span aria-hidden="true">$</span>
          <input
            name="cost"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            required
          />
        </span>
      </label>
      <label>
        Notes <span class="optional">(optional)</span>
        <textarea name="notes" maxLength={1000} rows={4} />
      </label>
      {error && <p class="form-error" role="alert">{error}</p>}
      <button class="primary-button" type="submit" disabled={saving}>
        {saving ? "Saving..." : "Save expense"}
      </button>
      <a class="secondary-button expense-cancel" href="/expenses">Cancel</a>
    </form>
  );
}
