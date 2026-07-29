import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("gera uma entrada estática no caminho do repositório", async () => {
  const html = await readFile("pages-dist/index.html", "utf8");
  const themeScript = await readFile("pages-dist/theme-init.js", "utf8");

  assert.match(html, /\/doseemdia\/assets\/index-[^"]+\.js/);
  assert.match(html, /href="\/doseemdia\/manifest\.webmanifest"/);
  assert.match(html, /src="\/doseemdia\/theme-init\.js"/);
  assert.match(themeScript, /hour >= 18 \|\| hour < 6/);
  assert.doesNotMatch(html, /localhost/);
});

test("mantém a instalação da PWA dentro do GitHub Pages", async () => {
  const manifest = JSON.parse(
    await readFile("pages-dist/manifest.webmanifest", "utf8"),
  );
  const worker = await readFile("pages-dist/sw.js", "utf8");

  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.match(worker, /self\.registration\.scope/);
});
