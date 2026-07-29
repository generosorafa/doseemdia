import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("renderiza a aplicação Dose em Dia", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Dose em Dia — sua rotina de medicamentos, com clareza<\/title>/i);

  if (/Protegendo sua rotina/i.test(html)) {
    assert.match(html, /Verificando sua sessão/i);
    assert.doesNotMatch(html, /Modo local ativo/i);
    assert.doesNotMatch(html, /não saem deste dispositivo/i);
  } else {
    assert.match(html, /vamos cuidar da sua rotina/i);
    assert.match(html, /Adicionar medicamento/i);
    assert.match(html, /Modo local ativo/i);
    assert.match(html, /não saem deste dispositivo/i);
  }
});

test("não envia marcadores ou dependências do protótipo inicial", async () => {
  const response = await render();
  const html = await response.text();

  assert.doesNotMatch(html, /codex-preview/i);
  assert.doesNotMatch(html, /react-loading-skeleton/i);
  assert.doesNotMatch(html, /Your site is taking shape/i);
  assert.doesNotMatch(html, /Starter Project/i);
});
