export type ScheduleMode = "interval" | "times";
export type DoseStatus = "pending" | "taken" | "skipped";

export type Dose = {
  id: string;
  scheduledAt: string;
  status: DoseStatus;
  recordedAt?: string;
};

export type Medication = {
  id: string;
  name: string;
  amount: number;
  unit: string;
  mode: ScheduleMode;
  intervalHours?: number;
  times?: string[];
  startsAt: string;
  durationDays: number;
  notes?: string;
  privateNotifications: boolean;
  createdAt: string;
  doses: Dose[];
};

export type ScheduleInput = {
  name: string;
  amount: number;
  unit: string;
  mode: ScheduleMode;
  intervalHours?: number;
  times?: string[];
  startsAt: string;
  durationDays: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DOSES = 500;

export function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function generateDoses(input: ScheduleInput): Dose[] {
  const start = new Date(input.startsAt);
  if (
    Number.isNaN(start.getTime()) ||
    !Number.isFinite(input.durationDays) ||
    input.durationDays < 1
  ) {
    return [];
  }

  const doses: Dose[] = [];

  if (input.mode === "interval") {
    const interval = Number(input.intervalHours);
    if (!Number.isFinite(interval) || interval <= 0) return [];

    const endExclusive = start.getTime() + input.durationDays * DAY_MS;
    const intervalMs = interval * 60 * 60 * 1000;

    for (
      let timestamp = start.getTime();
      timestamp < endExclusive && doses.length < MAX_DOSES;
      timestamp += intervalMs
    ) {
      doses.push({
        id: makeId("dose"),
        scheduledAt: new Date(timestamp).toISOString(),
        status: "pending",
      });
    }
  } else {
    const validTimes = (input.times ?? [])
      .map((time) => time.trim())
      .filter((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      .sort();

    for (let day = 0; day < input.durationDays; day += 1) {
      for (const time of validTimes) {
        if (doses.length >= MAX_DOSES) break;
        const [hours, minutes] = time.split(":").map(Number);
        const candidate = new Date(
          start.getFullYear(),
          start.getMonth(),
          start.getDate() + day,
          hours,
          minutes,
          0,
          0,
        );
        if (candidate.getTime() < start.getTime()) continue;
        doses.push({
          id: makeId("dose"),
          scheduledAt: candidate.toISOString(),
          status: "pending",
        });
      }
    }
  }

  return doses;
}

export function includesNightDose(doses: Dose[]) {
  return doses.some((dose) => {
    const hour = new Date(dose.scheduledAt).getHours();
    return hour >= 0 && hour < 6;
  });
}

export function isSameLocalDay(a: string | Date, b: string | Date) {
  const first = new Date(a);
  const second = new Date(b);
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateLong(value: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(value));
}

function escapeIcs(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}

function toIcsDate(value: string) {
  return new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

export function createCalendarFile(medications: Medication[]) {
  const now = toIcsDate(new Date().toISOString());
  const events = medications.flatMap((medication) =>
    medication.doses.map((dose) => {
      const title = medication.privateNotifications
        ? "Hora do seu medicamento"
        : `${medication.name} — ${medication.amount} ${medication.unit}`;
      const description = medication.privateNotifications
        ? `Dose registrada no Dose em Dia: ${medication.amount} ${medication.unit}.`
        : `${medication.name}: ${medication.amount} ${medication.unit}. Confira a prescrição antes de qualquer mudança.`;

      return [
        "BEGIN:VEVENT",
        `UID:${dose.id}@doseemdia.app`,
        `DTSTAMP:${now}`,
        `DTSTART:${toIcsDate(dose.scheduledAt)}`,
        "DURATION:PT10M",
        `SUMMARY:${escapeIcs(title)}`,
        `DESCRIPTION:${escapeIcs(description)}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT10M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcs(title)}`,
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    }),
  );

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Dose em Dia//PT-BR",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
