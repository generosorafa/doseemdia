export const THEME_STORAGE_KEY = "dose-em-dia:theme-override:v1";

export type Theme = "light" | "dark";

type ThemeOverride = {
  theme: Theme;
  expiresAt: number;
};

export function automaticTheme(date: Date): Theme {
  const hour = date.getHours();
  return hour >= 18 || hour < 6 ? "dark" : "light";
}

export function nextThemeTransition(date: Date) {
  const next = new Date(date);
  const hour = date.getHours();

  if (hour < 6) {
    next.setHours(6, 0, 0, 0);
  } else if (hour < 18) {
    next.setHours(18, 0, 0, 0);
  } else {
    next.setDate(next.getDate() + 1);
    next.setHours(6, 0, 0, 0);
  }

  return next;
}

export function resolveTheme(
  date: Date,
  rawOverride: string | null,
): Theme {
  if (rawOverride) {
    try {
      const override = JSON.parse(rawOverride) as ThemeOverride;
      if (
        (override.theme === "light" || override.theme === "dark") &&
        Number.isFinite(override.expiresAt) &&
        override.expiresAt > date.getTime()
      ) {
        return override.theme;
      }
    } catch {
      // Preferência inválida volta com segurança para o modo automático.
    }
  }

  return automaticTheme(date);
}
