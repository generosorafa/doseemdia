import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: "/doseemdia/",
  plugins: [react()],
  publicDir: resolve(projectRoot, "public"),
  build: {
    outDir: "pages-dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});
