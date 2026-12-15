import { test } from "node:test";
import assert from "node:assert/strict";
import { registroDoEnvio, remetenteLegivel, situacaoDoEnvio, situacoesDoEnvio } from "./envio.ts";
import { formatarDataHora } from "./format.ts";

test("situação: canal não configurado diz com honestidade que ainda não está disponível", () => {
  const email = situacaoDoEnvio("email", false, true);
  assert.equal(email.texto, "Ainda não disponível");
  assert.equal(email.classe, "badge badge--pendente");
  assert.match(email.detalhe, /ainda não está disponível/);
  assert.equal(situacaoDoEnvio("whatsapp", false, false).texto, "Ainda não disponível");
});

test("situação: Pro sai sozinho; Básico espera o Enviar", () => {
  const pro = situacaoDoEnvio("whatsapp", true, true);
  assert.equal(pro.texto, "Automático");
  assert.match(pro.detalhe, /pelo WhatsApp do BioFrequência/);
  const basico = situacaoDoEnvio("email", true, false);
  assert.equal(basico.texto, "Manual");
  assert.match(basico.detalhe, /clica em Enviar/);
});

test("topo e cards: cada canal com a própria situação, sem contradição", () => {
  const linhas = situacoesDoEnvio({ canais: { email: true, whatsapp: false }, envio_automatico: true });
  assert.deepEqual(
    linhas.map((l) => [l.tipo, l.situacao.texto]),
    [
      ["email", "Automático"],
      ["whatsapp", "Ainda não disponível"],
    ]
  );
  assert.deepEqual(linhas[1].situacao, situacaoDoEnvio("whatsapp", false, true));
});

test("remetente: WhatsApp do sistema, e-mail e número antigo da escola", () => {
  assert.equal(remetenteLegivel("sistema"), "WhatsApp do BioFrequência");
  assert.equal(remetenteLegivel("avisos@biofrequencia.test"), "avisos@biofrequencia.test");
  assert.equal(remetenteLegivel("5511999991111"), "(11) 99999-1111");
});

test("quem enviou: o Enviar do aviso, a mensagem da equipe e o aviso automático", () => {
  const base = { envio_manual_por: null, envio_manual_em: null, enviado_por: null, criado_em: "2026-12-14T13:00:00Z" };
  assert.equal(
    registroDoEnvio({ ...base, status_notificacao: "enviada", envio_manual_por: "Ana", envio_manual_em: "2026-12-14T13:30:00Z" }),
    `Enviado por Ana em ${formatarDataHora("2026-12-14T13:30:00Z")}`
  );
  assert.match(
    registroDoEnvio({ ...base, status_notificacao: "erro", envio_manual_por: "Ana", envio_manual_em: "2026-12-14T13:30:00Z" }) ?? "",
    /^Envio tentado por Ana em /
  );
  assert.equal(registroDoEnvio({ ...base, status_notificacao: "enviada", enviado_por: "Bia" }), `Enviado por Bia em ${formatarDataHora(base.criado_em)}`);
  assert.equal(registroDoEnvio({ ...base, status_notificacao: "pendente", enviado_por: "Bia" }), null);
  assert.equal(registroDoEnvio({ ...base, status_notificacao: "enviada" }), null);
});
