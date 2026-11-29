import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTATO_VAZIO,
  MENSAGEM_CONSENTIMENTO,
  MENSAGEM_MUITAS_TENTATIVAS,
  MENSAGEM_SUCESSO,
  corpoDoContato,
  interpretarRespostaContato,
  validarContato,
  type DadosContato,
} from "./contato.ts";

const valido: DadosContato = {
  ...CONTATO_VAZIO,
  nome: "Pessoa de Teste",
  email: "pessoa@exemplo.invalid",
  mensagem: "Quero conhecer o sistema na minha escola.",
  consentimento: true,
};

test("um contato completo passa; os opcionais podem ficar vazios", () => {
  assert.equal(validarContato(valido), null);
  assert.equal(validarContato({ ...valido, telefone: "(11) 98888-7777", escola: "Escola X", cargo: "Direção" }), null);
});

test("cada regra aponta o campo, com o nome dele na mensagem", () => {
  const casos: [Partial<DadosContato>, string, RegExp][] = [
    [{ nome: " A " }, "nome", /^Nome:/],
    [{ nome: "x".repeat(121) }, "nome", /^Nome:/],
    [{ email: "sem-arroba" }, "email", /^E-mail:/],
    [{ email: `${"a".repeat(140)}@exemplo.invalid` }, "email", /^E-mail:/],
    [{ telefone: "1234" }, "telefone", /^Telefone:/],
    [{ telefone: "(11) 98888-77776" }, "telefone", /^Telefone:/],
    [{ escola: "x".repeat(151) }, "escola", /^Escola:/],
    [{ cargo: "x".repeat(81) }, "cargo", /^Cargo:/],
    [{ mensagem: "curta" }, "mensagem", /^Mensagem:/],
    [{ mensagem: "x".repeat(2001) }, "mensagem", /^Mensagem:/],
  ];
  for (const [mudanca, campo, texto] of casos) {
    const erro = validarContato({ ...valido, ...mudanca });
    assert.equal(erro?.campo, campo, JSON.stringify(mudanca));
    assert.match(erro!.mensagem, texto);
  }
});

test("sem o consentimento, a mensagem da LGPD", () => {
  assert.deepEqual(validarContato({ ...valido, consentimento: false }), { campo: "consentimento", mensagem: MENSAGEM_CONSENTIMENTO });
});

test("o corpo segue o contrato: telefone só com dígitos, opcionais vazios como null e o campo-armadilha junto", () => {
  assert.deepEqual(corpoDoContato({ ...valido, nome: "  Pessoa de Teste ", telefone: "(11) 3333-4444", site: "" }), {
    nome: "Pessoa de Teste",
    email: "pessoa@exemplo.invalid",
    telefone: "1133334444",
    escola: null,
    cargo: null,
    mensagem: "Quero conhecer o sistema na minha escola.",
    consentimento: true,
    site: "",
  });
  assert.equal(corpoDoContato({ ...valido, site: "http://spam" }).site, "http://spam");
});

test("respostas da API: 201, 422, 429 e erro inesperado", () => {
  assert.deepEqual(interpretarRespostaContato(201, { sucesso: true, mensagem: MENSAGEM_SUCESSO }), { sucesso: true, mensagem: MENSAGEM_SUCESSO });
  assert.deepEqual(interpretarRespostaContato(201, null), { sucesso: true, mensagem: MENSAGEM_SUCESSO });
  assert.deepEqual(interpretarRespostaContato(422, { sucesso: false, mensagem: "Nome: muito curto." }), { sucesso: false, mensagem: "Nome: muito curto." });
  assert.deepEqual(interpretarRespostaContato(429, null), { sucesso: false, mensagem: MENSAGEM_MUITAS_TENTATIVAS });
  assert.deepEqual(interpretarRespostaContato(429, { mensagem: MENSAGEM_MUITAS_TENTATIVAS }), { sucesso: false, mensagem: MENSAGEM_MUITAS_TENTATIVAS });
  const erro = interpretarRespostaContato(502, null);
  assert.equal(erro.sucesso, false);
  assert.match(erro.mensagem, /HTTP 502/);
});
