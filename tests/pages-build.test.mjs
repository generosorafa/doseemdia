import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("gera uma entrada estática no caminho do repositório", async () => {
  const html = await readFile("pages-dist/index.html", "utf8");
  const themeScript = await readFile("pages-dist/theme-init.js", "utf8");
  const appleIcon = await readFile("pages-dist/icons/apple-touch-icon.png");

  assert.match(html, /\/doseemdia\/assets\/index-[^"]+\.js/);
  assert.match(html, /href="\/doseemdia\/manifest\.webmanifest"/);
  assert.match(
    html,
    /rel="apple-touch-icon"[\s\S]+href="\/doseemdia\/icons\/apple-touch-icon\.png"/,
  );
  assert.match(html, /src="\/doseemdia\/theme-init\.js"/);
  assert.match(themeScript, /hour >= 18 \|\| hour < 6/);
  assert.deepEqual([...appleIcon.subarray(1, 4)], [80, 78, 71]);
  assert.equal(appleIcon.readUInt32BE(16), 180);
  assert.equal(appleIcon.readUInt32BE(20), 180);
  assert.doesNotMatch(html, /localhost/);
});

test("mantém a instalação da PWA dentro do GitHub Pages", async () => {
  const manifest = JSON.parse(
    await readFile("pages-dist/manifest.webmanifest", "utf8"),
  );
  const worker = await readFile("pages-dist/sw.js", "utf8");

  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.deepEqual(
    manifest.icons.map(({ sizes, purpose }) => ({ sizes, purpose })),
    [
      { sizes: "192x192", purpose: "any" },
      { sizes: "512x512", purpose: "any" },
      { sizes: "512x512", purpose: "maskable" },
    ],
  );
  assert.match(worker, /self\.registration\.scope/);
});
