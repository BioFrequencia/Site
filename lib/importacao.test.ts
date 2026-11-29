import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bloqueioPorErro,
  formatarTelefone,
  juntarComE,
  oQueEntraOcorrencias,
  oQueEntraTurmas,
  problemaDaPlanilha,
  quantidade,
} from "./importacao.ts";

test("planilha: extensão e tamanho conferidos antes de enviar", () => {
  assert.equal(problemaDaPlanilha({ name: "Turmas.XLSX", size: 1000 }), null);
  assert.equal(problemaDaPlanilha({ name: "saidas.csv", size: 2 * 1024 * 1024 }), null);
  assert.match(problemaDaPlanilha({ name: "foto.png", size: 1000 }) ?? "", /\.xlsx/);
  assert.match(problemaDaPlanilha({ name: "sem-extensao", size: 1000 }) ?? "", /\.xlsx/);
  assert.match(problemaDaPlanilha({ name: "grande.xlsx", size: 2 * 1024 * 1024 + 1 }) ?? "", /2 MB/);
});

test("textos da importação com plural e 'e' antes do último", () => {
  assert.equal(quantidade(1, "turma", "turmas"), "1 turma");
  assert.equal(quantidade(0, "turma", "turmas"), "0 turmas");
  assert.equal(juntarComE(["a"]), "a");
  assert.equal(juntarComE(["a", "b", "c"]), "a, b e c");
  assert.equal(oQueEntraTurmas({ turmas_novas: 2, alunos_novos: 15 }), "2 turmas e 15 alunos");
  assert.equal(oQueEntraTurmas({ turmas_novas: 0, alunos_novos: 1 }), "1 aluno");
  assert.equal(oQueEntraTurmas({ turmas_novas: 0, alunos_novos: 0 }), "");
  assert.equal(oQueEntraOcorrencias({ atrasos_novos: 3, saidas_novas: 1 }), "3 entradas atrasadas e 1 saída antecipada");
  assert.equal(oQueEntraOcorrencias({ atrasos_novos: 0, saidas_novas: 2 }), "2 saídas antecipadas");
  assert.equal(
    oQueEntraOcorrencias({ atrasos_novos: 1, saidas_novas: 0, alunos_novos: 710, turmas_novas: 18 }),
    "1 entrada atrasada, 710 alunos novos e 18 turmas novas",
  );
  assert.equal(oQueEntraOcorrencias({ atrasos_novos: 0, saidas_novas: 0, alunos_novos: 1, turmas_novas: 0 }), "1 aluno novo");
  assert.equal(oQueEntraTurmas({ turmas_novas: 0, alunos_novos: 2, alunos_completados: 1 }), "2 alunos e 1 aluno completado");
  assert.equal(oQueEntraTurmas({ turmas_novas: 0, alunos_novos: 0, alunos_completados: 3 }), "3 alunos completados");
  assert.equal(bloqueioPorErro(0), "");
  assert.equal(bloqueioPorErro(1), "A planilha tem 1 linha com erro: corrija e envie a planilha de novo. Nada é importado enquanto houver erro.");
  assert.equal(bloqueioPorErro(4), "A planilha tem 4 linhas com erro: corrija e envie a planilha de novo. Nada é importado enquanto houver erro.");
});

test("telefone da prévia fica legível", () => {
  assert.equal(formatarTelefone("11988887777"), "(11) 98888-7777");
  assert.equal(formatarTelefone("1133334444"), "(11) 3333-4444");
  assert.equal(formatarTelefone("123"), "123");
});
