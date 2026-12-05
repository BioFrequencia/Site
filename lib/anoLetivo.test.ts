import { test } from "node:test";
import assert from "node:assert/strict";
import {
  destinoNaOrdem,
  doValor,
  eUltimaSerie,
  opcoesDeDestino,
  podeConcluir,
  seriesDaEscola,
  pedidoDoEncerramento,
  resumoDoEncerramento,
  serieDaTurma,
  turmasSemDestino,
  valorDaSugestao,
  valorInicialDaTurma,
  type SerieDaTurma,
} from "./anoLetivo.ts";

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

test("o pedido leva quem repetiu e vai para outra turma da mesma série", () => {
  const pedido = pedidoDoEncerramento(turmas, { 1: "turma-2" }, { 11: "repete-turma-3" }, undefined, false);
  assert.deepEqual(pedido.excecoes, [{ id_aluno: 11, destino: 3, resultado: "reprovado" }]);
  assert.equal(doValor("repete-turma-3"), 3);
  const resumo = resumoDoEncerramento(turmas, { 1: "turma-2", 2: "concluiu" }, { 11: "repete-turma-3" });
  assert.equal(resumo.repetem, 1);
  assert.equal(resumo.movidos, 1);
});

// ------------------------------------------------------------ ordem das séries (mesmos casos de tests/helpers_test.php da API)

test("série da turma: os jeitos de escrever das escolas", () => {
  assert.deepEqual(serieDaTurma("6º ano C"), { serie: 6, letra: "C", nivel: "EF" });
  assert.deepEqual(serieDaTurma("1ª série A"), { serie: 1, letra: "A", nivel: "EM" });
  assert.deepEqual(serieDaTurma("3ª Série EM A"), { serie: 3, letra: "A", nivel: "EM" });
  assert.deepEqual(serieDaTurma("1º A"), { serie: 1, letra: "A", nivel: "EF" });
  assert.deepEqual(serieDaTurma("1ª A"), { serie: 1, letra: "A", nivel: "EM" });
  assert.deepEqual(serieDaTurma("1A"), { serie: 1, letra: "A", nivel: null });
  assert.deepEqual(serieDaTurma("9 A"), { serie: 9, letra: "A", nivel: null });
  assert.deepEqual(serieDaTurma("1º ano B"), { serie: 1, letra: "B", nivel: "EF" });
  assert.deepEqual(serieDaTurma("2ª Série"), { serie: 2, letra: null, nivel: "EM" });
  assert.deepEqual(serieDaTurma("3°A"), { serie: 3, letra: "A", nivel: "EF" });
  assert.deepEqual(serieDaTurma("1º ANO A"), { serie: 1, letra: "A", nivel: "EF" });
  assert.equal(serieDaTurma("Sala Azul"), null);
  assert.equal(serieDaTurma("EJA Termo 1"), null);
  assert.equal(serieDaTurma("10º A"), null);
});

const escola = [
  [1, "1º ANO A"], [2, "2º ANO A"], [3, "3º ANO A"], [4, "2º ANO B"], [5, "9º ANO A"],
  [6, "1ª Série A"], [7, "3ª Série A"], [8, "Sala Azul"], [9, "1º ANO B"],
].map(([id_sala, nome_sala]) => ({ id_sala: id_sala as number, nome_sala: nome_sala as string, periodo_sala: null, alunos: [] }));
const vale = (origem: number, destino: Parameters<typeof destinoNaOrdem>[1], repetiu = false) => destinoNaOrdem(origem, destino, repetiu, escola);

test("ordem das séries: quem passou vai só para a série seguinte (do 9º ano, a 1ª série do Médio)", () => {
  assert.ok(vale(1, 2) && vale(1, 4) && vale(2, 3) && vale(5, 6));
  assert.ok(!vale(1, 3), "pular série");
  assert.ok(!vale(3, 2) && !vale(3, 1) && !vale(2, 9), "voltar de série");
  assert.ok(!vale(1, 9), "outra turma da mesma série");
  assert.ok(!vale(5, 7));
});

test("ordem das séries: ficar na turma só quando a escola não tem a série seguinte", () => {
  assert.ok(!vale(1, "manter") && !vale(1, 1) && !vale(5, "manter"));
  assert.ok(vale(3, "manter") && vale(7, "manter"));
});

test("ordem das séries: quem repetiu fica na mesma série, em qualquer turma dela", () => {
  assert.ok(vale(1, "manter", true) && vale(1, 9, true) && vale(1, 1, true));
  assert.ok(!vale(1, 2, true) && !vale(3, 2, true));
});

test("ordem das séries: só conclui da última série; transferido e abandono de qualquer uma", () => {
  assert.ok(vale(5, "concluiu") && vale(7, "concluiu"));
  assert.ok(!vale(1, "concluiu") && !vale(6, "concluiu"));
  assert.ok(vale(1, "transferido") && vale(6, "abandonou"));
});

test("ordem das séries: nome sem série (de um lado ou do outro) aceita qualquer destino", () => {
  assert.ok(vale(1, 8) && vale(8, 3) && vale(8, "concluiu") && vale(8, "manter") && vale(8, 1, true));
});

test('ordem das séries: escola que escreve "1A".."3H"', () => {
  const t = [[11, "1A"], [12, "2A"], [13, "3A"], [14, "3H"], [15, "2B"]].map(([id_sala, nome_sala]) => ({ id_sala: id_sala as number, nome_sala: nome_sala as string }));
  assert.ok(destinoNaOrdem(11, 12, false, t) && destinoNaOrdem(11, 15, false, t));
  assert.ok(!destinoNaOrdem(11, 13, false, t) && !destinoNaOrdem(13, 12, false, t));
  assert.ok(destinoNaOrdem(13, "concluiu", false, t) && destinoNaOrdem(14, "concluiu", false, t) && !destinoNaOrdem(12, "concluiu", false, t));
  assert.ok(destinoNaOrdem(12, 15, true, t));
});

test("ordem das séries: 3°A, 4ª série técnica e 9A sem etapa", () => {
  const graus = [{ id_sala: 1, nome_sala: "2°A" }, { id_sala: 2, nome_sala: "3°A" }];
  assert.ok(destinoNaOrdem(1, 2, false, graus) && !destinoNaOrdem(2, 1, false, graus));
  const tecnico = [{ id_sala: 1, nome_sala: "3ª série A" }, { id_sala: 2, nome_sala: "4ª série A" }];
  assert.ok(!destinoNaOrdem(1, "concluiu", false, tecnico) && destinoNaOrdem(1, 2, false, tecnico) && destinoNaOrdem(2, "concluiu", false, tecnico));
  assert.ok(destinoNaOrdem(1, 2, false, [{ id_sala: 1, nome_sala: "9A" }, { id_sala: 2, nome_sala: "1ª Série A" }]));
});

const comNomes = (nomes: [number, string][]) => nomes.map(([id_sala, nome_sala]) => ({ id_sala, nome_sala }));

test("ordem das séries: no Fundamental completo, o 9º ano não volta para o 1º ano", () => {
  const t = comNomes([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, `${n}º ano A`]));
  assert.ok(!destinoNaOrdem(9, 1, false, t) && destinoNaOrdem(9, "manter", false, t));
});

test('ordem das séries: escola "1A".."9A": o 9A não volta para o 1A, pode ficar ou concluir', () => {
  const t = comNomes([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, `${n}A`]));
  assert.ok(!destinoNaOrdem(9, 1, false, t) && destinoNaOrdem(9, "manter", false, t) && destinoNaOrdem(9, "concluiu", false, t));
  assert.ok(destinoNaOrdem(8, 9, false, t));
});

test('ordem das séries: Médio escrito "1°A".."3°A" ou "1º ANO A".."3º ANO A": a 3ª conclui', () => {
  for (const t of [comNomes([[1, "1°A"], [2, "2°A"], [3, "3°A"]]), comNomes([[1, "1º ANO A"], [2, "2º ANO A"], [3, "3º ANO A"]])]) {
    assert.ok(destinoNaOrdem(3, "concluiu", false, t) && !destinoNaOrdem(2, "concluiu", false, t) && !destinoNaOrdem(1, "concluiu", false, t));
    assert.ok(destinoNaOrdem(2, 3, false, t) && !destinoNaOrdem(3, 1, false, t));
  }
});

test('ordem das séries: 6º ao 9º ano com o Médio "1º ANO" ou "1A": o 9º sobe para o 1º e o 3º conclui', () => {
  const ano = comNomes([[6, "6º ANO A"], [7, "7º ANO A"], [8, "8º ANO A"], [9, "9º ANO A"], [1, "1º ANO A"], [2, "2º ANO A"], [3, "3º ANO A"]]);
  assert.ok(destinoNaOrdem(9, 1, false, ano) && !destinoNaOrdem(9, "manter", false, ano) && !destinoNaOrdem(9, 2, false, ano));
  assert.ok(destinoNaOrdem(3, "concluiu", false, ano));
  const semEtapa = comNomes([[8, "8º ano A"], [9, "9º ano A"], [1, "1A"], [2, "2A"], [3, "3A"]]);
  assert.ok(destinoNaOrdem(9, 1, false, semEtapa) && destinoNaOrdem(3, "concluiu", false, semEtapa) && !destinoNaOrdem(2, "concluiu", false, semEtapa));
});

test("ordem das séries: escola que vai até o 5º ano: o 5º conclui, o 4º não", () => {
  const t = comNomes([1, 2, 3, 4, 5].map((n) => [n, `${n}º ano A`]));
  assert.ok(destinoNaOrdem(5, "concluiu", false, t) && !destinoNaOrdem(4, "concluiu", false, t));
});

test('séries da escola: o "1º ano" só é Médio sem 4º/5º ano e sem turma escrita como Médio', () => {
  assert.equal(seriesDaEscola(comNomes([[1, "1º ANO A"], [3, "3º ANO A"]])).get(1)?.nivel, "EM");
  assert.equal(seriesDaEscola(comNomes([[1, "1º ano A"], [4, "4º ano A"]])).get(1)?.nivel, "EF");
  assert.equal(seriesDaEscola(comNomes([[1, "1º ANO A"], [2, "1ª Série A"]])).get(1)?.nivel, "EF");
  assert.equal(seriesDaEscola(comNomes([[1, "Sala Azul"]])).size, 0);
});

test("última série: 9º ano, 3ª série e, sem etapa, a maior da escola", () => {
  const s = (nome: string) => serieDaTurma(nome) as SerieDaTurma;
  assert.ok(eUltimaSerie(s("9º A"), []) && !eUltimaSerie(s("5º A"), [s("5º A")]));
  assert.ok(eUltimaSerie(s("3ª A"), [s("1ª A")]) && eUltimaSerie(s("2A"), [s("1A"), s("2A")]) && !eUltimaSerie(s("2A"), [s("3A")]));
  assert.ok(!podeConcluir(s("1ª Série A"), [s("1ª Série A"), s("3ª Série A")]), "com uma série acima, mesmo sem a seguinte");
  assert.ok(podeConcluir(s("5º ano A"), [s("4º ano A"), s("5º ano A")]));
});

test("o select da turma só oferece os destinos válidos", () => {
  const primeiro = opcoesDeDestino(escola[0], escola);
  assert.deepEqual(primeiro.turmas.map((t) => t.nome_sala), ["2º ANO A", "2º ANO B", "Sala Azul"]);
  assert.equal(primeiro.manter, false);
  assert.equal(primeiro.concluiu, false);
  assert.match(primeiro.aviso ?? "", /Sala Azul/);
  const repetiu = opcoesDeDestino(escola[0], escola, true);
  assert.deepEqual(repetiu.turmas.map((t) => t.nome_sala), ["Sala Azul", "1º ANO B"]);
  assert.equal(repetiu.manter, true);
  const nono = opcoesDeDestino(escola[4], escola);
  assert.deepEqual(nono.turmas.map((t) => t.nome_sala), ["1ª Série A", "Sala Azul"]);
  assert.equal(nono.concluiu, true);
  const semSerie = opcoesDeDestino(escola[7], escola);
  assert.equal(semSerie.turmas.length, escola.length - 1);
  assert.ok(semSerie.manter && semSerie.concluiu);
  assert.match(semSerie.aviso ?? "", /Não deu para ler a série/);
  assert.equal(semSerie.serieLida, false);
  assert.equal(primeiro.serieLida, true);
});

test("o select começa na sugestão quando ela vale; senão, a gestão escolhe", () => {
  const alunos = [{ id_aluno: 1, nome_aluno: "ANA" }];
  const primeiro = { ...escola[0], alunos, sugestao: { destino: 2 as const, motivo: "" } };
  assert.equal(valorInicialDaTurma(primeiro, escola), "turma-2");
  assert.equal(valorInicialDaTurma({ ...escola[0], alunos, sugestao: { destino: null, motivo: "" } }, escola), "");
  assert.equal(valorInicialDaTurma({ ...escola[2], alunos, sugestao: { destino: null, motivo: "" } }, escola), "manter");
  assert.equal(valorInicialDaTurma({ ...escola[7], alunos, sugestao: { destino: null, motivo: "" } }, escola), "manter");
});

test("turma sem alunos não pede destino: fica em \"Ficam na turma\"", () => {
  assert.equal(valorInicialDaTurma({ ...escola[0], sugestao: { destino: null, motivo: "" } }, escola), "manter");
});

test("o encerramento espera as turmas com alunos e sem destino escolhido", () => {
  assert.deepEqual(turmasSemDestino(turmas, { 1: "", 2: "concluiu", 3: "" }, {}), ["8º A"]);
  assert.deepEqual(turmasSemDestino(turmas, { 1: "", 2: "concluiu" }, { 10: "repete", 11: "transferido" }), []);
});
