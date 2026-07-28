import assert from "node:assert/strict";
import test from "node:test";
import {
  createCalendarFile,
  generateDoses,
  includesNightDose,
} from "../app/schedule.ts";

test("gera intervalos sem incluir o limite final do tratamento", () => {
  const doses = generateDoses({
    name: "Medicamento de teste",
    amount: 1,
    unit: "comprimido",
    mode: "interval",
    intervalHours: 4,
    startsAt: "2026-07-28T08:00:00.000Z",
    durationDays: 5,
  });

  assert.equal(doses.length, 30);
  assert.equal(doses[0].scheduledAt, "2026-07-28T08:00:00.000Z");
  assert.equal(doses.at(-1).scheduledAt, "2026-08-02T04:00:00.000Z");
});

test("mantém horários determinados separados do primeiro horário", () => {
  const start = new Date(2026, 6, 28, 7, 0, 0, 0);
  const doses = generateDoses({
    name: "Medicamento de teste",
    amount: 5,
    unit: "mL",
    mode: "times",
    times: ["08:00", "20:00"],
    startsAt: start.toISOString(),
    durationDays: 2,
  });

  assert.equal(doses.length, 4);
  assert.deepEqual(
    doses.map((dose) => new Date(dose.scheduledAt).getHours()),
    [8, 20, 8, 20],
  );
});

test("identifica horário de madrugada sem alterar a programação", () => {
  const doses = generateDoses({
    name: "Medicamento de teste",
    amount: 1,
    unit: "dose",
    mode: "interval",
    intervalHours: 4,
    startsAt: new Date(2026, 6, 28, 22, 0, 0, 0).toISOString(),
    durationDays: 1,
  });

  assert.equal(includesNightDose(doses), true);
  assert.equal(new Date(doses[1].scheduledAt).getHours(), 2);
});

test("arquivo de calendário respeita o modo de notificação privada", () => {
  const content = createCalendarFile([
    {
      id: "med-1",
      name: "Nome que deve ficar oculto",
      amount: 1,
      unit: "comprimido",
      mode: "interval",
      intervalHours: 8,
      startsAt: "2026-07-28T08:00:00.000Z",
      durationDays: 1,
      privateNotifications: true,
      createdAt: "2026-07-28T08:00:00.000Z",
      doses: [
        {
          id: "dose-1",
          scheduledAt: "2026-07-28T08:00:00.000Z",
          status: "pending",
        },
      ],
    },
  ]);

  assert.match(content, /SUMMARY:Hora do seu medicamento/);
  assert.doesNotMatch(content, /Nome que deve ficar oculto/);
  assert.match(content, /BEGIN:VALARM/);
});
