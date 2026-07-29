import assert from "node:assert/strict";
import test from "node:test";
import {
  automaticTheme,
  nextThemeTransition,
  resolveTheme,
} from "../app/theme.ts";

test("usa tema claro das 06h às 18h", () => {
  assert.equal(automaticTheme(new Date(2026, 6, 28, 6, 0)), "light");
  assert.equal(automaticTheme(new Date(2026, 6, 28, 17, 59)), "light");
});

test("usa tema escuro das 18h às 06h", () => {
  assert.equal(automaticTheme(new Date(2026, 6, 28, 18, 0)), "dark");
  assert.equal(automaticTheme(new Date(2026, 6, 29, 5, 59)), "dark");
});

test("mudança manual vale até a próxima transição", () => {
  const date = new Date(2026, 6, 28, 20, 0);
  const expiresAt = nextThemeTransition(date).getTime();
  const override = JSON.stringify({ theme: "light", expiresAt });

  assert.equal(resolveTheme(date, override), "light");
  assert.equal(
    resolveTheme(new Date(2026, 6, 29, 6, 1), override),
    "light",
  );
});

test("ignora uma preferência manual vencida", () => {
  const date = new Date(2026, 6, 28, 10, 0);
  const expiredOverride = JSON.stringify({
    theme: "dark",
    expiresAt: date.getTime() - 1,
  });

  assert.equal(resolveTheme(date, expiredOverride), "light");
});

test("calcula as transições automáticas das 06h e 18h", () => {
  assert.equal(nextThemeTransition(new Date(2026, 6, 28, 2, 0)).getHours(), 6);
  assert.equal(nextThemeTransition(new Date(2026, 6, 28, 10, 0)).getHours(), 18);

  const nextMorning = nextThemeTransition(new Date(2026, 6, 28, 20, 0));
  assert.equal(nextMorning.getDate(), 29);
  assert.equal(nextMorning.getHours(), 6);
});
