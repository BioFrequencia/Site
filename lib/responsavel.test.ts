import { test } from "node:test";
import assert from "node:assert/strict";
import {
  celularValido,
  cpfValido,
  digitosCpf,
  digitosTelefone,
  emailValido,
  erroDoCpf,
  errosDoContato,
  mascaraCpf,
  mascaraTelefone,
  rotuloEscolhaCanal,
} from "./responsavel.ts";

test("CPF: só 11 números, colado com ou sem pontuação", () => {
  assert.equal(digitosCpf("529.982.247-25"), "52998224725");
  assert.equal(digitosCpf("52998224725999"), "52998224725");
  assert.equal(digitosCpf(" 529 982 247 25 "), "52998224725");
});

test("CPF: máscara enquanto digita", () => {
  assert.equal(mascaraCpf(""), "");
  assert.equal(mascaraCpf("529"), "529");
  assert.equal(mascaraCpf("5299"), "529.9");
  assert.equal(mascaraCpf("5299822"), "529.982.2");
  assert.equal(mascaraCpf("52998224725"), "529.982.247-25");
});

test("CPF: dígitos verificadores e números repetidos", () => {
  assert.equal(cpfValido("529.982.247-25"), true);
  assert.equal(cpfValido("52998224724"), false);
  assert.equal(cpfValido("11111111111"), false);
  assert.equal(erroDoCpf("5299822"), "Digite os 11 números do CPF.");
  assert.equal(erroDoCpf("52998224724"), "CPF inválido: confira os números.");
  assert.equal(erroDoCpf("52998224725"), null);
});

test("telefone: máscara de celular e de fixo", () => {
  assert.equal(digitosTelefone("(11) 99999-00001"), "11999990000");
  assert.equal(digitosTelefone("+55 (11) 99999-0000"), "11999990000");
  assert.equal(digitosTelefone("(55) 99999-12345"), "55999991234");
  assert.equal(mascaraTelefone("1"), "(1");
  assert.equal(mascaraTelefone("119999"), "(11) 9999");
  assert.equal(mascaraTelefone("1133334444"), "(11) 3333-4444");
  assert.equal(mascaraTelefone("11999990000"), "(11) 99999-0000");
  assert.equal(celularValido("11999990000"), true);
  assert.equal(celularValido("1133334444"), false);
  assert.equal(celularValido("11399990000"), false);
});

test("contato conforme o canal: WhatsApp exige celular, e-mail exige e-mail", () => {
  assert.deepEqual(errosDoContato({ telefone: "11999990000", email: "", canal: "whatsapp" }), {});
  assert.match(errosDoContato({ telefone: "1133334444", email: "", canal: "whatsapp" }).telefone ?? "", /celular/);
  assert.deepEqual(errosDoContato({ telefone: "1133334444", email: "a@b.com", canal: "email" }), {});
  assert.match(errosDoContato({ telefone: "11999990000", email: "", canal: "email" }).email ?? "", /e-mail/);
  assert.match(errosDoContato({ telefone: "11999990000", email: "ana@", canal: "whatsapp" }).email ?? "", /inválido/);
  const ambos = errosDoContato({ telefone: "1133334444", email: "", canal: "ambos" });
  assert.ok(ambos.telefone && ambos.email);
  assert.equal(errosDoContato({ telefone: "", email: "", canal: "whatsapp" }).telefone, "Informe o telefone com DDD.");
  assert.equal(emailValido("Maria@Exemplo.com.br"), true);
});

test("rótulo do canal: Básico (manual) e Pro (automático)", () => {
  assert.equal(rotuloEscolhaCanal(false), "Como a escola prefere contatar");
  assert.equal(rotuloEscolhaCanal(true), "Avisos automáticos por");
});
