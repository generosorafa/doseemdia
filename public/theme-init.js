(() => {
  const storageKey = "dose-em-dia:theme-override:v1";
  const now = new Date();
  const hour = now.getHours();
  const automaticTheme = hour >= 18 || hour < 6 ? "dark" : "light";
  let theme = automaticTheme;

  try {
    const override = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (
      (override?.theme === "light" || override?.theme === "dark") &&
      Number.isFinite(override.expiresAt) &&
      override.expiresAt > now.getTime()
    ) {
      theme = override.theme;
    }
  } catch {}

  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute("content", theme === "dark" ? "#0e1715" : "#173e38");
  }
})();
