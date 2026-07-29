import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const hostingConfig = JSON.parse(
  await readFile(new URL("../firebase.json", import.meta.url), "utf8"),
).hosting;

const globalHeaders = hostingConfig.headers.find(
  (entry) => entry.source === "**",
).headers;
const contentSecurityPolicy = globalHeaders.find(
  (header) => header.key === "Content-Security-Policy",
).value;

function directive(name) {
  return (
    contentSecurityPolicy
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name} `)) ?? ""
  );
}

test("permite somente os recursos oficiais necessários ao login Google", () => {
  const scripts = directive("script-src");
  const connections = directive("connect-src");
  const frames = directive("frame-src");

  assert.match(scripts, /'self'/);
  assert.match(scripts, /https:\/\/apis\.google\.com(?:\s|$)/);
  assert.doesNotMatch(scripts, /'unsafe-eval'/);
  assert.doesNotMatch(scripts, /(?:^|\s)\*(?:\s|$)/);

  assert.match(connections, /https:\/\/\*\.googleapis\.com(?:\s|$)/);
  assert.match(frames, /'self'/);
  assert.match(frames, /https:\/\/accounts\.google\.com(?:\s|$)/);
  assert.match(frames, /https:\/\/\*\.firebaseapp\.com(?:\s|$)/);
});

test("não volta a usar redirect entre domínios no fluxo móvel", async () => {
  const firebaseClient = await readFile(
    new URL("../app/firebase-client.ts", import.meta.url),
    "utf8",
  );

  assert.match(firebaseClient, /signInWithPopup/);
  assert.doesNotMatch(firebaseClient, /signInWithRedirect|getRedirectResult/);
});
