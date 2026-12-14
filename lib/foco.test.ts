import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPilhaDeJanelas, destinoDoTab } from "./foco.ts";

test("destinoDoTab: nas bordas o foco dá a volta dentro da janela", () => {
  const campos = ["nome", "turma", "salvar"];
  assert.equal(destinoDoTab(campos, "salvar", false), "nome");
  assert.equal(destinoDoTab(campos, "nome", true), "salvar");
});

test("destinoDoTab: no meio da janela o navegador segue sozinho", () => {
  const campos = ["nome", "turma", "salvar"];
  assert.equal(destinoDoTab(campos, "nome", false), null);
  assert.equal(destinoDoTab(campos, "salvar", true), null);
});

test("destinoDoTab: foco fora da lista (na própria janela) vai ao primeiro ou ao último", () => {
  const campos = ["nome", "salvar"];
  assert.equal(destinoDoTab(campos, null, false), "nome");
  assert.equal(destinoDoTab(campos, "fora", true), "salvar");
  assert.equal(destinoDoTab([], "fora", false), null);
});

test("pilha de janelas: só a de cima responde, e a de baixo volta ao topo quando a de cima fecha", () => {
  const pilha = criarPilhaDeJanelas();
  const editar = Symbol("editar");
  const confirmar = Symbol("confirmar");
  pilha.abrir(editar);
  assert.equal(pilha.estaNoTopo(editar), true);
  pilha.abrir(confirmar);
  assert.equal(pilha.estaNoTopo(editar), false);
  assert.equal(pilha.estaNoTopo(confirmar), true);
  pilha.abrir(confirmar);
  assert.equal(pilha.quantidade, 2);
  pilha.fechar(confirmar);
  assert.equal(pilha.estaNoTopo(editar), true);
  pilha.fechar(editar);
  assert.equal(pilha.quantidade, 0);
  assert.equal(pilha.estaNoTopo(editar), false);
});
