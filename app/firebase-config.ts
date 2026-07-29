const requiredOptions = [
  import.meta.env.VITE_FIREBASE_API_KEY,
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  import.meta.env.VITE_FIREBASE_PROJECT_ID,
  import.meta.env.VITE_FIREBASE_APP_ID,
];

export const firebaseConfigured = requiredOptions.every(
  (value) => typeof value === "string" && value.trim().length > 0,
);

export const firebaseAppCheckConfigured =
  typeof import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY === "string" &&
  import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY.trim().length > 0;
