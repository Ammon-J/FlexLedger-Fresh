export type BlockRecord = {
  date: Date;
  startOdometer: number;
  endOdometer: number;
  milesDriven: number;
  earnings?: number;
  routeNotes?: string;
};

export type MaintenanceRecord = {
  date: Date;
  type: string;
  cost: number;
  odometer?: number;
  notes?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function requestBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

function dateValue(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

function numberValue(value: unknown): number | null {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function hasValue(
  body: Record<string, unknown>,
  key: string,
): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

export function isValidClientMutationId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
      .test(value);
}

export function normalizeBlock(
  body: Record<string, unknown>,
  previous?: Record<string, unknown>,
): BlockRecord | null {
  const date = dateValue(
    hasValue(body, "date") ? body.date : previous?.date,
  );
  const startOdometer = numberValue(
    hasValue(body, "startOdometer")
      ? body.startOdometer
      : previous?.startOdometer,
  );
  const endOdometer = numberValue(
    hasValue(body, "endOdometer") ? body.endOdometer : previous?.endOdometer,
  );
  if (
    !date || startOdometer === null || startOdometer < 0 ||
    endOdometer === null || endOdometer < startOdometer
  ) {
    return null;
  }

  const record: BlockRecord = {
    date,
    startOdometer,
    endOdometer,
    milesDriven: endOdometer - startOdometer,
  };
  const earningsValue = hasValue(body, "earnings")
    ? body.earnings
    : previous?.earnings;
  if (earningsValue !== undefined && earningsValue !== "") {
    const earnings = numberValue(earningsValue);
    if (
      earnings === null || earnings < 0 ||
      Number(earnings.toFixed(2)) !== earnings
    ) {
      return null;
    }
    record.earnings = earnings;
  }

  const notesValue = hasValue(body, "routeNotes")
    ? body.routeNotes
    : previous?.routeNotes;
  if (notesValue !== undefined && notesValue !== "") {
    if (typeof notesValue !== "string" || notesValue.length > 1000) {
      return null;
    }
    record.routeNotes = notesValue.trim();
  }
  return record;
}

export function normalizeMaintenance(
  body: Record<string, unknown>,
  previous?: Record<string, unknown>,
): MaintenanceRecord | null {
  const date = dateValue(hasValue(body, "date") ? body.date : previous?.date);
  const typeValue = hasValue(body, "type") ? body.type : previous?.type;
  if (
    !date || typeof typeValue !== "string" || !typeValue.trim() ||
    typeValue.trim().length > 100
  ) {
    return null;
  }
  const costValue = hasValue(body, "cost") ? body.cost : previous?.cost;
  const cost = numberValue(costValue);
  if (
    cost === null || cost < 0 || Number(cost.toFixed(2)) !== cost
  ) {
    return null;
  }
  const record: MaintenanceRecord = { date, type: typeValue.trim(), cost };

  const odometerValue = hasValue(body, "odometer")
    ? body.odometer
    : previous?.odometer;
  if (odometerValue !== undefined && odometerValue !== "") {
    const odometer = numberValue(odometerValue);
    if (odometer === null || odometer < 0) return null;
    record.odometer = odometer;
  }

  const notesValue = hasValue(body, "notes") ? body.notes : previous?.notes;
  if (notesValue !== undefined && notesValue !== "") {
    if (typeof notesValue !== "string" || notesValue.length > 1000) {
      return null;
    }
    record.notes = notesValue.trim();
  }
  return record;
}
