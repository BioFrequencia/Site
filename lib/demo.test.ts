import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ESCOLA_DEMO,
  REGRAS_DEMO,
  alertasDaDemo,
  alunoPertoDoLimite,
  avisaFamilia,
  calcularSituacao,
  diaDeAulaMaisRecente,
  diasDeAulaNaJanela,
  estadoInicialDemo,
  horarioSugerido,
  indicadoresDoAluno,
  registrarNaDemo,
  resumoDaDemo,
  validarRegistro,
  type EstadoDemo,
} from "./demo.ts";

// Quarta-feira, 18/11/2026, meio-dia em São Paulo.
const QUARTA = new Date("2026-11-18T15:00:00Z");
// Domingo, 22/11/2026: a demonstração usa a sexta-feira anterior.
const DOMINGO = new Date("2026-11-22T15:00:00Z");

function aluno(estado: EstadoDemo, nome: string) {
  const encontrado = estado.alunos.find((a) => a.nome === nome);
  assert.ok(encontrado, nome);
  return encontrado;
}

test("o dia da demonstração é o dia de aula mais recente", () => {
  assert.equal(diaDeAulaMaisRecente("2026-11-18"), "2026-11-18");
  assert.equal(diaDeAulaMaisRecente("2026-11-22"), "2026-11-20");
  assert.equal(diaDeAulaMaisRecente("2026-11-21"), "2026-11-20");
  assert.equal(estadoInicialDemo(DOMINGO).hoje, "2026-11-20");
});

test("a janela de 30 dias conta só de segunda a sexta", () => {
  const dias = diasDeAulaNaJanela("2026-11-18");
  assert.equal(dias[0], "2026-11-18");
  assert.equal(dias.length, 22);
  assert.ok(dias.every((d) => d >= "2026-10-20" && d <= "2026-11-18"));
  assert.ok(!dias.includes("2026-11-15")); // domingo
});

test("situação: metade do limite é perto, o limite avisa a família e o dobro é crítico", () => {
  assert.deepEqual(calcularSituacao(0, 20), { status: "Regular", prioridade: null, ocorrencias: 0, taxa: 0 });
  assert.equal(calcularSituacao(1, 20).status, "Regular"); // 5%
  assert.equal(calcularSituacao(2, 20).status, "Perto do limite"); // 10%
  assert.equal(calcularSituacao(4, 20).status, "Acima do limite"); // 20%
  assert.equal(calcularSituacao(8, 20).status, "Crítico"); // 40%
  assert.equal(calcularSituacao(3, 20).prioridade, "baixa");
  assert.equal(calcularSituacao(4, 20).prioridade, "media");
  assert.equal(calcularSituacao(8, 20).prioridade, "alta");
  assert.equal(calcularSituacao(0, 0).status, "Sem dias de aula");
  assert.equal(calcularSituacao(0, 0).taxa, null);
});

test("sem o mínimo de ocorrências não há aviso, mesmo com porcentagem alta", () => {
  // 2 em 5 dias = 40%, mas o mínimo é 3.
  const situacao = calcularSituacao(2, 5);
  assert.equal(situacao.status, "Perto do limite");
  assert.equal(avisaFamilia(situacao), false);
  assert.equal(avisaFamilia(calcularSituacao(3, 5)), true);
});

test("a escola fictícia não tem nenhum nome real e começa sem registros hoje", () => {
  const estado = estadoInicialDemo(QUARTA);
  assert.equal(ESCOLA_DEMO, "Escola Estadual Exemplo");
  assert.equal(estado.alunos.length, 18);
  assert.equal(estado.turmas.length, 3);
  const ficticio = /(Exemplo|Fictíci[oa]|Demonstração|Simulad[oa]|Modelo|Amostra|Teste)$/;
  for (const a of estado.alunos) {
    assert.match(a.nome, ficticio);
    assert.match(a.responsavel.nome, ficticio);
    assert.match(a.responsavel.contato, /^\(00\) |@exemplo\.invalid$/);
  }
  assert.equal(estado.registros.filter((r) => r.data === estado.hoje).length, 0);
  assert.ok(estado.registros.every((r) => diasDeAulaNaJanela(estado.hoje).includes(r.data)));
});

test("a escola fictícia tem alunos em cada situação, qualquer que seja o dia", () => {
  for (const agora of [QUARTA, DOMINGO, new Date("2026-02-02T15:00:00Z"), new Date("2026-03-31T15:00:00Z")]) {
    const estado = estadoInicialDemo(agora);
    assert.equal(indicadoresDoAluno(estado, aluno(estado, "Davi Simulado").id).atrasos.status, "Crítico");
    assert.equal(indicadoresDoAluno(estado, aluno(estado, "Elisa Modelo").id).atrasos.status, "Acima do limite");
    assert.equal(indicadoresDoAluno(estado, aluno(estado, "Bruno Fictício").id).atrasos.status, "Perto do limite");
    assert.equal(indicadoresDoAluno(estado, aluno(estado, "Ana Exemplo").id).status, "Regular");
    assert.equal(alunoPertoDoLimite(estado)?.nome, "Bruno Fictício");
  }
});

test("quem já passou do limite começa com o aviso à família", () => {
  const estado = estadoInicialDemo(QUARTA);
  const davi = aluno(estado, "Davi Simulado");
  const avisos = estado.avisos.filter((a) => a.idAluno === davi.id);
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].tipo, "limite");
  assert.match(avisos[0].texto, /acima do limite de 20%/);
  assert.equal(estado.avisos.filter((a) => a.idAluno === aluno(estado, "Ana Exemplo").id).length, 0);
});

test("alertas: da prioridade mais alta para a mais baixa, sem quem está regular", () => {
  const estado = estadoInicialDemo(QUARTA);
  const alertas = alertasDaDemo(estado);
  assert.equal(alertas[0].aluno.nome, "Davi Simulado");
  assert.equal(alertas[0].situacao.prioridade, "alta");
  assert.ok(alertas.every((a) => a.situacao.prioridade !== null));
  assert.ok(!alertas.some((a) => a.aluno.nome === "Ana Exemplo"));
  const pesos = { alta: 3, media: 2, baixa: 1 };
  for (let i = 1; i < alertas.length; i++) {
    assert.ok(pesos[alertas[i - 1].situacao.prioridade!] >= pesos[alertas[i].situacao.prioridade!]);
  }
});

test("o registro respeita a tolerância, o horário da turma e um por dia", () => {
  const estado = estadoInicialDemo(QUARTA);
  const ana = aluno(estado, "Ana Exemplo"); // 6º ano A, das 07:00 às 12:20
  const pedido = { idAluno: ana.id, tipo: "atraso" as const, hora: "07:30", motivo: null };
  assert.equal(validarRegistro(estado, pedido), null);
  assert.match(validarRegistro(estado, { ...pedido, hora: "07:10" })!, /tolerância de 10 minutos/);
  assert.match(validarRegistro(estado, { ...pedido, hora: "13:30" })!, /Fora do horário da turma 6º ano A/);
  assert.match(validarRegistro(estado, { ...pedido, hora: "7h30" })!, /HH:MM/);
  assert.match(validarRegistro(estado, { ...pedido, idAluno: 999 })!, /Escolha um aluno/);
  // A saída antecipada não tem tolerância.
  assert.equal(validarRegistro(estado, { ...pedido, tipo: "saida", hora: "07:05" }), null);

  // O horário sugerido pelo formulário sempre passa.
  const turma = estado.turmas.find((t) => t.id === ana.idTurma)!;
  assert.equal(horarioSugerido(turma, "atraso"), "07:25");
  assert.equal(horarioSugerido(turma, "saida"), "10:50");
  for (const t of estado.turmas) {
    for (const tipo of ["atraso", "saida"] as const) {
      const alguem = estado.alunos.find((a) => a.idTurma === t.id && a.nome !== "Bruno Fictício")!;
      assert.equal(validarRegistro(estado, { idAluno: alguem.id, tipo, hora: horarioSugerido(t, tipo), motivo: null }), null);
    }
  }

  const primeiro = registrarNaDemo(estado, pedido);
  assert.ok(primeiro.ok);
  assert.match(validarRegistro(primeiro.estado, { ...pedido, hora: "08:00" })!, /no máximo um registro de cada tipo por dia/);
  assert.equal(validarRegistro(primeiro.estado, { ...pedido, tipo: "saida", hora: "10:00" }), null);
});

test("registrar fica só na memória: o estado anterior não muda", () => {
  const estado = estadoInicialDemo(QUARTA);
  const registrosAntes = estado.registros.length;
  const avisosAntes = estado.avisos.length;
  const resultado = registrarNaDemo(estado, { idAluno: aluno(estado, "Ana Exemplo").id, tipo: "atraso", hora: "07:40", motivo: "  Trânsito " });
  assert.ok(resultado.ok);
  assert.equal(estado.registros.length, registrosAntes);
  assert.equal(estado.avisos.length, avisosAntes);
  assert.equal(resultado.estado.registros.length, registrosAntes + 1);
  assert.equal(resultado.registro.data, estado.hoje);
  assert.equal(resultado.registro.motivo, "Trânsito");
  assert.equal(resumoDaDemo(resultado.estado).registrosHoje, 1);
});

test("cada registro gera a mensagem à família; passar do limite gera também o aviso de limite", () => {
  const estado = estadoInicialDemo(QUARTA);
  const ana = aluno(estado, "Ana Exemplo");
  const comum = registrarNaDemo(estado, { idAluno: ana.id, tipo: "atraso", hora: "07:40", motivo: "Trânsito" });
  assert.ok(comum.ok);
  assert.equal(comum.avisos.length, 1);
  assert.equal(comum.avisos[0].tipo, "registro");
  assert.equal(comum.avisos[0].para, "Marta Exemplo (mãe)");
  assert.match(comum.avisos[0].texto, /^Olá, Marta\. A Escola Estadual Exemplo informa que Ana Exemplo teve uma entrada atrasada hoje \(18\/11\), às 07:40\. Motivo informado: Trânsito\./);

  const bruno = aluno(estado, "Bruno Fictício");
  const limite = registrarNaDemo(estado, { idAluno: bruno.id, tipo: "atraso", hora: "07:25", motivo: null });
  assert.ok(limite.ok);
  assert.equal(limite.antes.status, "Perto do limite");
  assert.equal(limite.depois.status, "Acima do limite");
  assert.deepEqual(limite.avisos.map((a) => a.tipo), ["registro", "limite"]);
  assert.match(limite.avisos[1].texto, /Bruno Fictício teve 5 entradas atrasadas nos últimos 30 dias \(23% dos dias de aula\)/);
  assert.equal(resumoDaDemo(limite.estado).alertas, resumoDaDemo(estado).alertas); // Bruno já era alerta (perto)
});

test("o aviso de limite não se repete dentro do intervalo", () => {
  const estado = estadoInicialDemo(QUARTA);
  const davi = aluno(estado, "Davi Simulado");
  const ultimoAviso = estado.avisos.find((a) => a.idAluno === davi.id)!;
  const resultado = registrarNaDemo(estado, { idAluno: davi.id, tipo: "atraso", hora: "07:50", motivo: null });
  assert.ok(resultado.ok);
  const dentroDoIntervalo = ultimoAviso.data > "2026-11-11";
  assert.deepEqual(
    resultado.avisos.map((a) => a.tipo),
    dentroDoIntervalo ? ["registro"] : ["registro", "limite"]
  );

  // Um aviso de limite de hoje sempre segura o próximo.
  const comAvisoHoje: EstadoDemo = {
    ...estado,
    avisos: [...estado.avisos, { ...ultimoAviso, id: 9999, data: estado.hoje }],
  };
  const repetido = registrarNaDemo(comAvisoHoje, { idAluno: davi.id, tipo: "atraso", hora: "07:50", motivo: null });
  assert.ok(repetido.ok);
  assert.deepEqual(repetido.avisos.map((a) => a.tipo), ["registro"]);
});

test("resumo do painel da demonstração", () => {
  const estado = estadoInicialDemo(QUARTA);
  const resumo = resumoDaDemo(estado);
  assert.equal(resumo.alunos, 18);
  assert.equal(resumo.turmas, 3);
  assert.equal(resumo.diasLetivos, 22);
  assert.equal(resumo.atrasos + resumo.saidas, estado.registros.length);
  assert.equal(resumo.avisos, estado.avisos.length);
  assert.ok(resumo.alertas >= 4);
  const esperado = ((18 * 22 - resumo.atrasos) / (18 * 22)) * 100;
  assert.equal(resumo.pontualidade, esperado);
  assert.equal(REGRAS_DEMO.limitePercentual, 20);
});
