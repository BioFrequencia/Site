import { test } from "node:test";
import assert from "node:assert/strict";
import { doValor, pedidoDoEncerramento, resumoDoEncerramento, valorDaSugestao } from "./anoLetivo.ts";

const turmas = [
  { id_sala: 1, nome_sala: "8º A", periodo_sala: "Matutino", alunos: [{ id_aluno: 10, nome_aluno: "ANA" }, { id_aluno: 11, nome_aluno: "BIA" }] },
  { id_sala: 2, nome_sala: "9º A", periodo_sala: "Matutino", alunos: [{ id_aluno: 20, nome_aluno: "CAIO" }] },
  { id_sala: 3, nome_sala: "7º A", periodo_sala: "Matutino", alunos: [] },
];

test("fim do ano: turma que passa, turma que conclui e quem repete", () => {
  assert.deepEqual(resumoDoEncerramento(turmas, { 1: "turma-2", 2: "concluiu" }, { 11: "repete" }), {
    movidos: 1,
    repetem: 1,
    saem: 1,
    ficam: 0,
    turmasVazias: [],
  });
});

test("fim do ano: sem escolha, todo mundo fica; mandar a turma para ela mesma também", () => {
  assert.deepEqual(resumoDoEncerramento(turmas, {}, {}), { movidos: 0, repetem: 0, saem: 0, ficam: 3, turmasVazias: [] });
  assert.deepEqual(resumoDoEncerramento(turmas, { 1: "turma-1" }, {}).ficam, 3);
});

test("fim do ano: exceção de saída vale mesmo com a turma ficando; quem deixou a escola também sai", () => {
  assert.deepEqual(resumoDoEncerramento(turmas, {}, { 20: "transferido", 10: "abandonou" }).saem, 2);
});

test("fim do ano: a turma que perde todos e não recebe ninguém pode ser encerrada (a vazia de antes, não)", () => {
  assert.deepEqual(resumoDoEncerramento(turmas, { 1: "turma-2", 2: "concluiu" }, {}).turmasVazias, ["8º A"]);
  assert.deepEqual(resumoDoEncerramento(turmas, { 1: "turma-3", 2: "concluiu" }, {}).turmasVazias, ["8º A", "9º A"]);
});

test("o valor do select vira o destino da API", () => {
  assert.equal(doValor("turma-12"), 12);
  assert.equal(doValor("concluiu"), "concluiu");
  assert.equal(doValor("repete"), "manter");
  assert.equal(doValor("abandonou"), "abandonou");
});

test("a sugestão da API preenche o select da turma", () => {
  assert.equal(valorDaSugestao({ destino: 7, motivo: "Próxima série: 7º A." }), "turma-7");
  assert.equal(valorDaSugestao({ destino: "concluiu", motivo: "Última série." }), "concluiu");
  assert.equal(valorDaSugestao({ destino: null, motivo: "Escolha." }), "manter");
  assert.equal(valorDaSugestao(undefined), "manter");
});

test("o pedido leva só as turmas que mudam, as exceções e o resultado de quem repete", () => {
  assert.deepEqual(pedidoDoEncerramento(turmas, { 1: "turma-2", 2: "concluiu", 3: "manter" }, { 11: "repete", 10: "" }, 2027, false), {
    ano_novo: 2027,
    turmas: [
      { id_sala: 1, destino: 2 },
      { id_sala: 2, destino: "concluiu" },
    ],
    excecoes: [{ id_aluno: 11, destino: "manter", resultado: "reprovado" }],
    encerrar_turmas_vazias: false,
  });
});
