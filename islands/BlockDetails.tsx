import { useEffect, useState } from "preact/hooks";

interface Block {
  date: string;
  startOdometer: number;
  endOdometer: number;
  milesDriven?: number;
  earnings?: number;
  routeNotes?: string;
}

interface BlockDetailsProps {
  id: string;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default function BlockDetails({ id }: BlockDetailsProps) {
  const [block, setBlock] = useState<Block | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch(`/api/blocks/${encodeURIComponent(id)}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        const result = await response.json() as {
          block?: Block;
          message?: string;
        };
        if (!response.ok) {
          setError(result.message ?? "The delivery block could not be loaded.");
          return;
        }
        if (!result.block) {
          throw new Error("The delivery block response was empty.");
        }
        setBlock(result.block);
      })
      .catch((cause) => {
        console.error("Could not load delivery block details:", cause);
        setError("The delivery block could not be loaded. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave(event: Event) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    setError("");
    setSaving(true);
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(
          Object.fromEntries(new FormData(form).entries()),
        ),
      });
      const result = await response.json() as {
        block?: Block;
        message?: string;
      };
      if (!response.ok) {
        setError(result.message ?? "The delivery block could not be updated.");
        return;
      }
      if (!result.block) {
        throw new Error("The updated delivery block response was empty.");
      }
      setBlock(result.block);
      setEditing(false);
    } catch (cause) {
      console.error("Could not update delivery block:", cause);
      setError("The delivery block could not be updated. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!globalThis.confirm("Are your sure you wan to delete this block?")) {
      return;
    }
    setError("");
    setDeleting(true);
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setError(result.message ?? "The delivery block could not be deleted.");
        return;
      }
      globalThis.location.assign("/dashboard?deleted=1");
    } catch (cause) {
      console.error("Could not delete delivery block:", cause);
      setError("The delivery block could not be deleted. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <p class="block-detail-message">Loading delivery block...</p>;
  }

  if (!block) {
    return (
      <div class="block-detail-message" role="alert">
        <p>{error}</p>
        {error.includes("Sign in") && (
          <a class="secondary-button" href="/login">Sign in</a>
        )}
      </div>
    );
  }

  const milesDriven = block.milesDriven ??
    block.endOdometer - block.startOdometer;
  const routeNotes = block.routeNotes?.trim();

  if (editing) {
    return (
      <form class="auth-form block-detail-form" onSubmit={handleSave}>
        <label>
          Date<input
            name="date"
            type="date"
            defaultValue={block.date.slice(0, 10)}
            required
          />
        </label>
        <div class="name-fields">
          <label>
            Start odometer<input
              name="startOdometer"
              type="number"
              min="0"
              step="1"
              defaultValue={block.startOdometer}
              required
            />
          </label>
          <label>
            End odometer<input
              name="endOdometer"
              type="number"
              min="0"
              step="1"
              defaultValue={block.endOdometer}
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
            defaultValue={block.earnings ?? ""}
          />
        </label>
        <label>
          Route notes <span class="optional">(optional)</span>
          <textarea
            name="routeNotes"
            maxLength={1000}
            rows={3}
            defaultValue={block.routeNotes ?? ""}
          />
        </label>
        <div class="block-detail-form-actions">
          <button class="primary-button" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            class="secondary-button"
            type="button"
            onClick={() => {
              setError("");
              setEditing(false);
            }}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
        {error && <p class="form-error" role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <>
      <article class="block-detail-card">
        <header class="block-detail-summary">
          <div>
            <span class="block-detail-kicker">DELIVERY BLOCK</span>
            <h2>{formatDate(block.date)}</h2>
          </div>
          <span class="block-detail-status">✓ Saved</span>
        </header>
        <div class="block-detail-mileage">
          <span>Miles driven</span>
          <strong>
            {milesDriven.toLocaleString()} <small>mi</small>
          </strong>
          <p>
            Odometer: {block.startOdometer.toLocaleString()} →{" "}
            {block.endOdometer.toLocaleString()}
          </p>
        </div>
        <dl class="block-detail-fields">
          <div>
            <dt>Earnings</dt>
            <dd>${(block.earnings ?? 0).toFixed(2)}</dd>
          </div>
          <div class="block-detail-notes">
            <dt>Route notes</dt>
            <dd>
              {routeNotes || "No notes added for this delivery block"}
            </dd>
          </div>
        </dl>
      </article>
      <div class="block-detail-actions">
        <button
          class="primary-button"
          type="button"
          onClick={() => {
            setError("");
            setEditing(true);
          }}
          disabled={deleting}
        >
          Edit block
        </button>
        <button
          class="danger-button"
          type="button"
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Delete Block"}
        </button>
      </div>
      {error && (
        <p class="form-error block-detail-error" role="alert">{error}</p>
      )}
    </>
  );
}
