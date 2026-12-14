import { test } from "node:test";
import assert from "node:assert/strict";
import {
  erroDaPergunta,
  PERGUNTA_MAXIMO,
  perguntaLimpa,
  PERIODOS_PRONTOS,
  periodoDoPronto,
  periodoPorExtenso,
  situacaoDepoisDaFalha,
  telaDoAssistente,
  textoDasRestantes,
  blocosDaResposta,
  avisoDePrivacidade,
  contextoDaPergunta,
  conversaGuardada,
  itemDaConversaGuardada,
  AVISO_DA_RESPOSTA,
} from "./assistente.ts";
import type { SituacaoDoAssistente } from "./types.ts";

const HOJE = "2026-12-12";

function situacao(mudancas: Partial<SituacaoDoAssistente> = {}): SituacaoDoAssistente {
  return {
    disponivel: true,
    motivo: null,
    mensagem: null,
    perguntas_restantes_hoje: 48,
    limite_diario: 50,
    pode_gerenciar: false,
    sugestoes: ["Quais turmas tiveram mais entradas atrasadas no período?"],
    ...mudancas,
  };
}

test("os períodos prontos terminam hoje e contam o dia de hoje", () => {
  assert.deepEqual(periodoDoPronto("7_dias", HOJE), { inicio: "2026-12-06", fim: HOJE });
  assert.deepEqual(periodoDoPronto("30_dias", HOJE), { inicio: "2026-11-13", fim: HOJE });
  assert.deepEqual(periodoDoPronto("90_dias", HOJE), { inicio: "2026-09-14", fim: HOJE });
  assert.deepEqual(periodoDoPronto("este_mes", HOJE), { inicio: "2026-12-01", fim: HOJE });
});

test("o mês passado vai do dia 1 ao último dia, também na virada do ano e em fevereiro", () => {
  assert.deepEqual(periodoDoPronto("mes_passado", HOJE), { inicio: "2026-11-01", fim: "2026-11-30" });
  assert.deepEqual(periodoDoPronto("mes_passado", "2027-01-05"), { inicio: "2026-12-01", fim: "2026-12-31" });
  assert.deepEqual(periodoDoPronto("mes_passado", "2028-03-10"), { inicio: "2028-02-01", fim: "2028-02-29" });
  assert.deepEqual(periodoDoPronto("30_dias", "2027-01-05"), { inicio: "2026-12-07", fim: "2027-01-05" });
});

test("todos os períodos prontos cabem no máximo da API (366 dias)", () => {
  for (const pronto of PERIODOS_PRONTOS) {
    const { inicio, fim } = periodoDoPronto(pronto.valor, HOJE);
    const dias = (Date.parse(fim) - Date.parse(inicio)) / 86_400_000 + 1;
    assert.ok(dias >= 1 && dias <= 366, pronto.valor);
  }
});

test("o período aparece por extenso", () => {
  assert.equal(periodoPorExtenso({ inicio: "2026-11-13", fim: HOJE }), "de 13/11/2026 a 12/12/2026");
  assert.equal(periodoPorExtenso({ inicio: HOJE, fim: HOJE }), "em 12/12/2026");
});

test("a pergunta é conferida como na API: de 3 a 500 caracteres, sem contar espaços repetidos", () => {
  assert.equal(perguntaLimpa("  Quais   turmas\n atrasaram? "), "Quais turmas atrasaram?");
  assert.equal(erroDaPergunta("Quais turmas atrasaram?"), null);
  assert.match(erroDaPergunta("   ")!, /Escreva a pergunta/);
  assert.match(erroDaPergunta("oi")!, /Escreva a pergunta/);
  assert.equal(erroDaPergunta("a".repeat(PERGUNTA_MAXIMO)), null);
  assert.match(erroDaPergunta("a".repeat(PERGUNTA_MAXIMO + 1))!, /no máximo 500/);
  // 800 caracteres digitados, 399 depois de juntar as quebras de linha.
  assert.equal(erroDaPergunta("a\n\n\n".repeat(200)), null);
});

test("a tela: perguntas, cartão do Pro ou em breve", () => {
  assert.equal(telaDoAssistente(situacao()), "perguntar");
  assert.equal(telaDoAssistente(situacao({ motivo: "limite_diario", disponivel: false })), "perguntar");
  assert.equal(telaDoAssistente(situacao({ motivo: "recurso_do_plano_pro", disponivel: false })), "plano_pro");
  assert.equal(telaDoAssistente(situacao({ motivo: "ia_desligada", disponivel: false })), "em_breve");
});

test("as perguntas que restam hoje", () => {
  assert.equal(textoDasRestantes(48, 50), "Restam 48 de 50 perguntas hoje.");
  assert.equal(textoDasRestantes(1, 50), "Resta 1 de 50 perguntas hoje.");
  assert.equal(textoDasRestantes(0, 50), "Nenhuma pergunta restante hoje.");
});

test("o 403 do Pro, o 503 da IA desligada e o 429 do limite mudam a tela na hora", () => {
  const pro = situacaoDepoisDaFalha(situacao(), {
    status: 403,
    mensagem: "O assistente com IA faz parte do plano Pro. Para usar, mude para o Pro em Escola › Plano.",
    dados: { codigo: "recurso_do_plano_pro", recurso: "assistente_ia", pode_gerenciar: true },
  });
  assert.equal(pro?.motivo, "recurso_do_plano_pro");
  assert.equal(pro?.pode_gerenciar, true);
  assert.equal(pro && telaDoAssistente(pro), "plano_pro");

  const desligada = situacaoDepoisDaFalha(situacao(), {
    status: 503,
    mensagem: "O assistente com IA não está disponível no momento.",
    dados: { codigo: "ia_indisponivel", motivo: "ia_desligada" },
  });
  assert.equal(desligada?.motivo, "ia_desligada");
  assert.equal(desligada?.perguntas_restantes_hoje, 0);

  const limite = situacaoDepoisDaFalha(situacao(), {
    status: 429,
    mensagem: "A escola já fez todas as perguntas.",
    dados: { codigo: "limite_diario_ia", limite: 50, perguntas_restantes_hoje: 0 },
  });
  assert.equal(limite?.motivo, "limite_diario");
  assert.equal(limite?.disponivel, false);
  assert.equal(limite?.perguntas_restantes_hoje, 0);
  assert.equal(limite?.mensagem, "A escola já fez todas as perguntas.");
});

test("falhas só da pergunta (provedor, campo, turma, rede) ficam na conversa", () => {
  const atual = situacao();
  assert.equal(situacaoDepoisDaFalha(atual, { status: 503, mensagem: "x", dados: { codigo: "ia_indisponivel", motivo: "provedor" } }), null);
  assert.equal(
    situacaoDepoisDaFalha(atual, { status: 503, mensagem: "x", dados: { codigo: "ia_indisponivel", motivo: "limite_do_provedor" } }),
    null
  );
  assert.equal(situacaoDepoisDaFalha(atual, { status: 422, mensagem: "x", dados: { campo: "pergunta" } }), null);
  assert.equal(situacaoDepoisDaFalha(atual, { status: 404, mensagem: "Turma não encontrada.", dados: null }), null);
  assert.equal(situacaoDepoisDaFalha(atual, { mensagem: "Não foi possível conectar ao servidor.", dados: null }), null);
  assert.equal(situacaoDepoisDaFalha(atual, { status: 403, mensagem: "x", dados: { codigo: "assinatura_necessaria" } }), null);
});

test("a resposta vira parágrafos e listas, com negrito e sem as outras marcas", () => {
  const bruto = "## Resumo\r\n\r\n**Turma 7A** teve `12` entradas atrasadas.\n* Aluno João: 5\n- Aluna Maria: 4  \n\n\n\n1. Conversar com as famílias.\n2) Rever o horário.";
  assert.deepEqual(blocosDaResposta(bruto), [
    { tipo: "paragrafo", linhas: [[{ texto: "Resumo", negrito: false }]] },
    {
      tipo: "paragrafo",
      linhas: [[{ texto: "Turma 7A", negrito: true }, { texto: " teve 12 entradas atrasadas.", negrito: false }]],
    },
    { tipo: "lista", ordenada: false, itens: [[{ texto: "Aluno João: 5", negrito: false }], [{ texto: "Aluna Maria: 4", negrito: false }]] },
    { tipo: "lista", ordenada: true, itens: [[{ texto: "Conversar com as famílias.", negrito: false }], [{ texto: "Rever o horário.", negrito: false }]] },
  ]);
  assert.deepEqual(blocosDaResposta("Linha um\nLinha dois\n• antigo"), [
    { tipo: "paragrafo", linhas: [[{ texto: "Linha um", negrito: false }], [{ texto: "Linha dois", negrito: false }]] },
    { tipo: "lista", ordenada: false, itens: [[{ texto: "antigo", negrito: false }]] },
  ]);
  assert.deepEqual(blocosDaResposta("  As saídas caíram -3% no período.  "), [
    { tipo: "paragrafo", linhas: [[{ texto: "As saídas caíram -3% no período.", negrito: false }]] },
  ]);
  assert.deepEqual(blocosDaResposta("   \n"), []);
});

test("conversa guardada: só quando a API diz que guarda (API antiga ou sem chave: não)", () => {
  assert.equal(conversaGuardada({ conversa_guardada: true }), true);
  assert.equal(conversaGuardada({ conversa_guardada: false }), false);
  assert.equal(conversaGuardada({}), false);
});

test("aviso de privacidade: 30 dias, só para você nesta escola, nomes não vão à IA e o Limpar apaga agora", () => {
  const guardada = avisoDePrivacidade({ conversa_guardada: true, dias_da_conversa: 30 });
  assert.match(guardada, /guardadas por 30 dias, visíveis só para você nesta escola/);
  assert.match(guardada, /nomes dos alunos não são enviados ao serviço de IA/);
  assert.match(guardada, /Limpar a conversa” apaga tudo agora/);
  assert.match(avisoDePrivacidade({ conversa_guardada: false }), /não ficam guardadas/);
});

test("item guardado vira item da conversa, com o período, a turma e o aviso da IA", () => {
  const item = itemDaConversaGuardada({
    id: 9,
    pergunta: "Como está a turma?",
    resposta: "Tudo certo.",
    periodo: { inicio: "2026-11-13", fim: "2026-12-12" },
    id_turma: 3,
    turma: "7º A",
    criado_em: "2026-12-12 10:00:00",
    expira_em: "2027-01-11 10:00:00",
  });
  assert.deepEqual(item, {
    id: 9,
    pergunta: "Como está a turma?",
    contexto: "de 13/11/2026 a 12/12/2026 · 7º A",
    resposta: "Tudo certo.",
    aviso: AVISO_DA_RESPOSTA,
  });
  assert.equal(contextoDaPergunta({ inicio: "2026-12-12", fim: "2026-12-12" }, null), "em 12/12/2026 · Todas as turmas");
});
