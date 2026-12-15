import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DOCUMENTOS_LEGAIS, aceiteDoDocumento, ehDocumentoLegal, textoParaHash } from "./documentosLegais.ts";

test("o hash de cada documento confere com o texto (mudou o texto: mude a versão e o hash)", () => {
  for (const documento of Object.values(DOCUMENTOS_LEGAIS)) {
    const calculado = createHash("sha256").update(textoParaHash(documento)).digest("hex");
    assert.equal(documento.hash, calculado, `${documento.id}: hash novo ${calculado}`);
  }
});

test("os rascunhos marcam as decisões jurídicas e os campos a preencher", () => {
  const politica = textoParaHash(DOCUMENTOS_LEGAIS["politica-de-privacidade"]);
  for (const trecho of ["[decisão jurídica]", "{RAZAO_SOCIAL}", "{CNPJ}", "{ENDERECO}", "{EMAIL_ENCARREGADO}", "Supabase", "VLibras"]) {
    assert.ok(politica.includes(trecho), trecho);
  }
});

test("aceite: documento, versão e hash; reconhece os ids", () => {
  assert.deepEqual(aceiteDoDocumento("termos-de-uso"), {
    documento: "termos-de-uso",
    versao: DOCUMENTOS_LEGAIS["termos-de-uso"].versao,
    hash_sha256: DOCUMENTOS_LEGAIS["termos-de-uso"].hash,
  });
  assert.ok(ehDocumentoLegal("acordo-tratamento-dados"));
  assert.ok(!ehDocumentoLegal("outro"));
});
