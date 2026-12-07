import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acaoManualDaNotificacao,
  alternarDestino,
  destinosSugeridos,
  linkWhatsapp,
  novaChaveDeEnvio,
  rotuloComoSai,
  seloDoEnvio,
  temDestino,
  tituloDoEnvio,
} from "./mensagens.ts";
import { rotuloTipoAviso } from "./avisos.ts";
import type { ContatoResponsavel } from "./types.ts";

const responsavel = (id: number, sugeridos: ("whatsapp" | "email")[]): ContatoResponsavel => ({
  id_responsavel: id,
  nome: `Responsável ${id}`,
  parentesco: null,
  telefone: "11999990001",
  email: null,
  canal_preferido: "whatsapp",
  whatsapp: true,
  email_disponivel: false,
  sugeridos,
});

test("os destinos já vêm marcados pelo canal preferido de cada responsável", () => {
  assert.deepEqual(destinosSugeridos([responsavel(1, ["whatsapp"]), responsavel(2, ["whatsapp", "email"])]), [
    { id_responsavel: 1, canal: "whatsapp" },
    { id_responsavel: 2, canal: "whatsapp" },
    { id_responsavel: 2, canal: "email" },
  ]);
  assert.deepEqual(destinosSugeridos([]), []);
});

test("ligar e desligar um destino", () => {
  const ligado = alternarDestino([], { id_responsavel: 1, canal: "email" });
  assert.equal(temDestino(ligado, 1, "email"), true);
  assert.equal(temDestino(ligado, 1, "whatsapp"), false);
  assert.deepEqual(alternarDestino(ligado, { id_responsavel: 1, canal: "email" }), []);
});

test("como a mensagem sai e o selo de cada situação", () => {
  assert.equal(rotuloComoSai("whatsapp", "automatico"), "Sai pelo WhatsApp da escola");
  assert.match(rotuloComoSai("whatsapp", "link"), /link/);
  assert.match(rotuloComoSai("email", "fila"), /texto pronto/);
  assert.equal(seloDoEnvio("enviada").texto, "Enviada");
  assert.equal(seloDoEnvio("erro").classe, "badge badge--erro");
  assert.equal(seloDoEnvio("pendente").texto, "Para mandar");
  assert.equal(rotuloTipoAviso("manual"), "Mensagem da coordenação");
});

test("o título do resultado diz o que aconteceu de fato", () => {
  assert.equal(tituloDoEnvio({ enviadas: 0, pendentes: 0, erros: 1 }), "A mensagem não saiu");
  assert.equal(tituloDoEnvio({ enviadas: 1, pendentes: 0, erros: 1 }), "Mensagem enviada, com erro em parte");
  assert.equal(tituloDoEnvio({ enviadas: 0, pendentes: 2, erros: 0 }), "Mensagem pronta: falta mandar pelo link");
  assert.equal(tituloDoEnvio({ enviadas: 2, pendentes: 0, erros: 0 }), "Mensagem enviada");
});

test("link do WhatsApp com o 55 do Brasil e o texto codificado", () => {
  assert.equal(linkWhatsapp("(11) 99999-0001", "Olá, Maria & cia"), "https://wa.me/5511999990001?text=Ol%C3%A1%2C%20Maria%20%26%20cia");
  assert.equal(linkWhatsapp("5511999990001", "oi"), "https://wa.me/5511999990001?text=oi");
  assert.equal(linkWhatsapp("123", "oi"), null);
  assert.equal(linkWhatsapp(null, "oi"), null);
});

test("cada mensagem nova ganha uma chave diferente", () => {
  const a = novaChaveDeEnvio();
  assert.match(a, /^[0-9a-f-]{36}$/);
  assert.notEqual(a, novaChaveDeEnvio());
});

test("notificação que não saiu: o e-mail ganha o botão do mailto, o WhatsApp o do wa.me", () => {
  const base = { status_notificacao: "pendente" as const, mensagem: "Aviso da escola", telefone_responsavel: "11999990001" };
  const email = acaoManualDaNotificacao({ ...base, canal: "email", link: "mailto:mae@exemplo.com?subject=Aviso&body=Oi" });
  assert.deepEqual(email, { href: "mailto:mae@exemplo.com?subject=Aviso&body=Oi", rotulo: "Enviar pelo e-mail" });
  const whatsapp = acaoManualDaNotificacao({ ...base, canal: "whatsapp", link: "https://wa.me/5511999990001?text=Oi" });
  assert.equal(whatsapp?.rotulo, "Abrir no WhatsApp");
});

test("notificação enviada, sem contato ou já gravada como wa.me: sem botão extra", () => {
  const base = { mensagem: "Aviso", telefone_responsavel: "11999990001", canal: "email" };
  assert.equal(acaoManualDaNotificacao({ ...base, status_notificacao: "enviada", link: "mailto:a@b.com" }), null);
  assert.equal(acaoManualDaNotificacao({ ...base, status_notificacao: "pendente", link: null }), null);
  const gravadaComoLink = "https://wa.me/5511999990001?text=Oi";
  assert.equal(
    acaoManualDaNotificacao({ ...base, canal: "whatsapp", status_notificacao: "pendente", mensagem: gravadaComoLink, link: gravadaComoLink }),
    null
  );
});

test("API de antes do link: o WhatsApp com erro continua com o link montado aqui", () => {
  const acao = acaoManualDaNotificacao({ status_notificacao: "erro", canal: "whatsapp", mensagem: "Oi", telefone_responsavel: "11999990001" });
  assert.equal(acao?.href, "https://wa.me/5511999990001?text=Oi");
});
