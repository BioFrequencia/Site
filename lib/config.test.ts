// node --test (ver "npm test"): sem dependências, o Node lê TypeScript direto.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  API_URL_DESENVOLVIMENTO,
  apiUrlDoBuild,
  normalizarBaseUrl,
  resolverApiUrl,
} from "./config.ts";
import * as config from "./config.ts";

test("normaliza a URL base com uma barra no fim", () => {
  assert.equal(normalizarBaseUrl(" https://api.exemplo.com//"), "https://api.exemplo.com/");
  assert.equal(normalizarBaseUrl("https://api.exemplo.com"), "https://api.exemplo.com/");
});

test("NEXT_PUBLIC_API_URL vazia ou ausente = não definida", () => {
  assert.equal(apiUrlDoBuild(undefined), null);
  assert.equal(apiUrlDoBuild("   "), null);
  assert.equal(apiUrlDoBuild("https://api.onrender.com"), "https://api.onrender.com/");
});

test("produção com a variável: usa sempre a do build, ignorando o que está salvo no navegador", () => {
  // Regressão: o site publicado continuava usando um localhost salvo no localStorage.
  assert.equal(resolverApiUrl("https://api.onrender.com/", "http://localhost/BioFrequenciaApi/", true), "https://api.onrender.com/");
});

test("produção SEM a variável: nunca cai em localhost", () => {
  assert.equal(resolverApiUrl(null, null, true), null);
  assert.equal(resolverApiUrl(null, "http://localhost/BioFrequenciaApi/", true), null);
});

test("desenvolvimento: endereço salvo na tela de login, ou o XAMPP local", () => {
  assert.equal(resolverApiUrl(null, "http://192.168.0.10/api", false), "http://192.168.0.10/api/");
  assert.equal(resolverApiUrl(null, null, false), API_URL_DESENVOLVIMENTO);
  assert.equal(resolverApiUrl(null, "  ", false), API_URL_DESENVOLVIMENTO);
});

test("nenhum endereço de download do GitHub: os arquivos saem do próprio site (lib/downloads.ts)", () => {
  // Regressão: os botões da página de downloads levavam a escola para o GitHub.
  for (const [nome, valor] of Object.entries(config)) {
    assert.ok(!String(valor).includes("github.com"), `${nome} aponta para o GitHub`);
  }
});
