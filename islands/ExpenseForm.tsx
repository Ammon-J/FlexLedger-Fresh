import { useState } from "preact/hooks";

export default function ExpenseForm() {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: Event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const form = event.currentTarget as HTMLFormElement;
      const response = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries())),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setError(result.message ?? "The expense could not be saved.");
        return;
      }
      globalThis.location.assign("/expenses");
    } catch (cause) {
      console.error("Could not save vehicle expense:", cause);
      setError("The server could not be reached. Please try again.");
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
