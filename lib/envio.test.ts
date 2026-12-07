import { test } from "node:test";
import assert from "node:assert/strict";
import { credencialMascarada, remetenteLegivel, resumoCanaisDasEscolas, situacaoDoCanal, situacaoDoCanalNoPlano } from "./envio.ts";
import type { CanalEnvio } from "./types.ts";

const canal = (mudancas: Partial<CanalEnvio> = {}): CanalEnvio => ({
  provedor: "brevo",
  remetente: "secretaria@escola.test",
  nome_remetente: "E.E. Teste",
  id_numero: null,
  modelo: null,
  idioma_modelo: null,
  credencial_final: "1234",
  verificado_em: null,
  ultimo_teste_em: null,
  ultimo_erro: null,
  atualizado_em: "2026-11-20 10:00:00",
  atualizado_por: "Ana",
  ...mudancas,
});

test("situação: sem canal próprio, diz por onde os avisos saem", () => {
  assert.equal(situacaoDoCanal("email", null, true).texto, "Usando o do sistema");
  assert.match(situacaoDoCanal("email", null, true).detalhe, /remetente do BioFrequência/);
  assert.equal(situacaoDoCanal("whatsapp", null, false).texto, "Sem envio automático");
  assert.match(situacaoDoCanal("whatsapp", null, false).detalhe, /link pronto/);
});

test("situação: o erro vale mais que a conferência antiga", () => {
  const comErro = situacaoDoCanal("email", canal({ verificado_em: "2026-11-01 08:00:00", ultimo_erro: "chave inválida" }), true);
  assert.equal(comErro.classe, "badge badge--erro");
  assert.equal(comErro.detalhe, "Último erro: chave inválida");
});

test("situação: conferido ou ainda não conferido", () => {
  const conferido = situacaoDoCanal("whatsapp", canal({ provedor: "meta", verificado_em: "2026-11-20T13:00:00Z" }), false);
  assert.equal(conferido.texto, "Conferido");
  assert.match(conferido.detalhe, /^Conferido em /);
  const naoConferido = situacaoDoCanal("email", canal(), false);
  assert.equal(naoConferido.texto, "Não conferido");
  assert.equal(naoConferido.classe, "badge badge--atencao");
  assert.match(naoConferido.detalhe, /Enviar teste/);
});

test("situação: conferência inconclusiva (texto em ultimo_erro, sem verificado_em) é não conferido", () => {
  const inconclusivo = situacaoDoCanal("email", canal({ ultimo_erro: "o provedor não respondeu a tempo" }), true);
  assert.equal(inconclusivo.classe, "badge badge--atencao");
  assert.equal(inconclusivo.texto, "Não conferido");
  assert.equal(inconclusivo.detalhe, "Ainda não conferido: o provedor não respondeu a tempo");
});

test("credencial: o final da chave aparece com os pontos, uma vez só", () => {
  assert.equal(credencialMascarada("1234"), "••••1234");
  assert.equal(credencialMascarada("••••1234"), "••••1234");
  assert.equal(credencialMascarada(null), null);
  assert.equal(credencialMascarada(""), null);
});

test("remetente: e-mail como está, número sem o 55 e o WhatsApp do sistema", () => {
  assert.equal(remetenteLegivel("secretaria@escola.test"), "secretaria@escola.test");
  assert.equal(remetenteLegivel("5511999991111"), "(11) 99999-1111");
  assert.equal(remetenteLegivel("551133334444"), "(11) 3333-4444");
  assert.equal(remetenteLegivel("sistema"), "WhatsApp do BioFrequência");
});

test("diagnóstico: quantas escolas têm canal próprio", () => {
  assert.equal(resumoCanaisDasEscolas({ escolas: 0, verificadas: 0, com_erro: 0 }), "Nenhuma escola com canal próprio: todas usam o do sistema.");
  assert.equal(resumoCanaisDasEscolas({ escolas: 1, verificadas: 1, com_erro: 0 }), "1 escola com canal próprio (1 conferido).");
  assert.equal(resumoCanaisDasEscolas({ escolas: 3, verificadas: 2, com_erro: 1 }), "3 escolas com canal próprio (2 conferidos, 1 com erro).");
});

test("plano sem envio automático: o canal da escola fica só guardado para o Pro", () => {
  const semCanal = situacaoDoCanalNoPlano("email", null, true, false);
  assert.equal(semCanal.texto, "Não configurado");
  assert.doesNotMatch(semCanal.detalhe, /remetente do BioFrequência/);
  const guardado = situacaoDoCanalNoPlano("whatsapp", canal({ verificado_em: "2026-11-01 08:00:00" }), true, false);
  assert.equal(guardado.texto, "Guardado para o Pro");
  assert.match(guardado.detalhe, /Notificações/);
});

test("plano com envio automático: o selo de sempre", () => {
  assert.deepEqual(situacaoDoCanalNoPlano("email", null, true, true), situacaoDoCanal("email", null, true));
});
