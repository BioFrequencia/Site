// Assistente BioFrequência (IA do plano Pro): as escolhas da tela. Quem
// decide se a escola pode perguntar é a API (ia/situacao.php); aqui ficam
// os períodos prontos, a conferência da pergunta e os textos. Funções
// puras, testadas em assistente.test.ts.

import { formatarData, hojeNaEscola } from "./format.ts";
import type { ItemGuardadoDoAssistente, PeriodoDaPergunta, SituacaoDoAssistente } from "./types";

export const PERGUNTA_MINIMO = 3;
export const PERGUNTA_MAXIMO = 500;

export type PeriodoPronto = "7_dias" | "30_dias" | "este_mes" | "mes_passado" | "90_dias";

export const PERIODO_PADRAO: PeriodoPronto = "30_dias";

export const PERIODOS_PRONTOS: readonly { valor: PeriodoPronto; rotulo: string; rotuloCurto?: string }[] = [
  { valor: "7_dias", rotulo: "Últimos 7 dias", rotuloCurto: "7 dias" },
  { valor: "30_dias", rotulo: "Últimos 30 dias", rotuloCurto: "30 dias" },
  { valor: "este_mes", rotulo: "Este mês" },
  { valor: "mes_passado", rotulo: "Mês passado" },
  { valor: "90_dias", rotulo: "Últimos 90 dias", rotuloCurto: "90 dias" },
];

function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** As datas do período escolhido, até hoje (no calendário da escola). */
export function periodoDoPronto(pronto: PeriodoPronto, hoje: string = hojeNaEscola()): PeriodoDaPergunta {
  const [ano, mes] = hoje.split("-").map(Number);
  switch (pronto) {
    case "7_dias":
      return { inicio: somarDias(hoje, -6), fim: hoje };
    case "este_mes":
      return { inicio: hoje.slice(0, 8) + "01", fim: hoje };
    case "mes_passado": {
      const fim = new Date(Date.UTC(ano, mes - 1, 0)).toISOString().slice(0, 10);
      return { inicio: fim.slice(0, 8) + "01", fim };
    }
    case "90_dias":
      return { inicio: somarDias(hoje, -89), fim: hoje };
    default:
      return { inicio: somarDias(hoje, -29), fim: hoje };
  }
}

/** "de 13/11/2026 a 12/12/2026" (ou "em 12/12/2026", um dia só). */
export function periodoPorExtenso(periodo: PeriodoDaPergunta): string {
  if (periodo.inicio === periodo.fim) return `em ${formatarData(periodo.inicio)}`;
  return `de ${formatarData(periodo.inicio)} a ${formatarData(periodo.fim)}`;
}

/** A pergunta como a API recebe: espaços e quebras de linha viram um espaço só. */
export function perguntaLimpa(texto: string): string {
  return texto.replace(/\s+/g, " ").trim();
}

/** Confere a pergunta antes de mandar (a API confere de novo). null: tudo certo. */
export function erroDaPergunta(texto: string): string | null {
  const pergunta = perguntaLimpa(texto);
  if (pergunta.length < PERGUNTA_MINIMO) return "Escreva a pergunta para o assistente.";
  if (pergunta.length > PERGUNTA_MAXIMO) return `A pergunta pode ter no máximo ${PERGUNTA_MAXIMO} caracteres.`;
  return null;
}

/** O mesmo aviso que a API manda junto de cada resposta. */
export const AVISO_DA_RESPOSTA = "Resposta gerada por IA a partir dos registros da escola. Confira os números antes de decidir.";

/** "de 13/11/2026 a 12/12/2026 · Todas as turmas" */
export function contextoDaPergunta(periodo: PeriodoDaPergunta, turma: string | null): string {
  return `${periodoPorExtenso(periodo)} · ${turma ?? "Todas as turmas"}`;
}

/** Se a API guarda a conversa (API antiga ou sem a chave de criptografia: não guarda). */
export function conversaGuardada(situacao: Pick<SituacaoDoAssistente, "conversa_guardada">): boolean {
  return situacao.conversa_guardada === true;
}

/** O aviso de privacidade acima da conversa. */
export function avisoDePrivacidade(situacao: Pick<SituacaoDoAssistente, "conversa_guardada" | "dias_da_conversa">): string {
  if (!conversaGuardada(situacao)) {
    return "Os nomes dos alunos não são enviados ao serviço de IA, e a pergunta e a resposta não ficam guardadas.";
  }
  const dias = situacao.dias_da_conversa ?? 30;
  return (
    `Suas perguntas e respostas ficam guardadas por ${dias} dias, visíveis só para você nesta escola, e depois são apagadas. ` +
    "Os nomes dos alunos não são enviados ao serviço de IA. “Limpar a conversa” apaga tudo agora."
  );
}

/** Um item guardado (ia/conversa.php) como a tela mostra. */
export function itemDaConversaGuardada(item: ItemGuardadoDoAssistente) {
  return {
    id: item.id,
    pergunta: item.pergunta,
    contexto: contextoDaPergunta(item.periodo, item.turma),
    resposta: item.resposta,
    aviso: AVISO_DA_RESPOSTA,
  };
}

export type TelaDoAssistente = "perguntar" | "plano_pro" | "em_breve";

/** O que a tela mostra: as perguntas (também no limite do dia, com o aviso), o cartão do Pro ou o "em breve". */
export function telaDoAssistente(situacao: Pick<SituacaoDoAssistente, "motivo">): TelaDoAssistente {
  if (situacao.motivo === "recurso_do_plano_pro") return "plano_pro";
  if (situacao.motivo === "ia_desligada") return "em_breve";
  return "perguntar";
}

/** "Restam 12 de 50 perguntas hoje." */
export function textoDasRestantes(restantes: number, limite: number): string {
  if (restantes <= 0) return "Nenhuma pergunta restante hoje.";
  if (restantes === 1) return `Resta 1 de ${limite} perguntas hoje.`;
  return `Restam ${restantes} de ${limite} perguntas hoje.`;
}

/**
 * A situação depois de uma pergunta recusada: o 403 do Pro, o 503 da IA
 * desligada e o 429 do limite do dia mudam a tela na hora. null: a falha
 * é só desta pergunta (campo inválido, turma, provedor fora do ar) e
 * aparece na conversa.
 */
export function situacaoDepoisDaFalha(
  situacao: SituacaoDoAssistente,
  resposta: { status?: number; mensagem: string; dados?: unknown }
): SituacaoDoAssistente | null {
  const dados = (resposta.dados ?? {}) as { codigo?: unknown; motivo?: unknown; pode_gerenciar?: unknown };
  const mensagem = resposta.mensagem || null;
  if (resposta.status === 403 && dados.codigo === "recurso_do_plano_pro") {
    const podeGerenciar = typeof dados.pode_gerenciar === "boolean" ? dados.pode_gerenciar : situacao.pode_gerenciar;
    return { ...situacao, disponivel: false, motivo: "recurso_do_plano_pro", mensagem, pode_gerenciar: podeGerenciar };
  }
  if (resposta.status === 503 && dados.codigo === "ia_indisponivel" && dados.motivo === "ia_desligada") {
    return { ...situacao, disponivel: false, motivo: "ia_desligada", mensagem, perguntas_restantes_hoje: 0 };
  }
  if (resposta.status === 429 && dados.codigo === "limite_diario_ia") {
    return { ...situacao, disponivel: false, motivo: "limite_diario", mensagem, perguntas_restantes_hoje: 0 };
  }
  return null;
}

/** Um trecho de texto, em negrito ou não. */
export interface TrechoDaResposta {
  texto: string;
  negrito: boolean;
}

/** Parágrafo ou lista da resposta, para a tela montar sem HTML do modelo. */
export type BlocoDaResposta =
  | { tipo: "paragrafo"; linhas: TrechoDaResposta[][] }
  | { tipo: "lista"; ordenada: boolean; itens: TrechoDaResposta[][] };

const ITEM_SEM_ORDEM = /^[ \t]*(?:[*\-•])[ \t]+(.*)$/;
const ITEM_NUMERADO = /^[ \t]*\d{1,3}[.)][ \t]+(.*)$/;

function trechos(linha: string): TrechoDaResposta[] {
  const limpa = linha.replace(/`([^`]*)`/g, "$1").replace(/__(.+?)__/g, "**$1**");
  return limpa
    .split(/\*\*(.+?)\*\*/g)
    .map((texto, i) => ({ texto, negrito: i % 2 === 1 }))
    .filter((trecho) => trecho.texto !== "");
}

/**
 * A resposta do modelo (markdown simples) em parágrafos e listas: títulos
 * (#) viram parágrafos, **negrito** é mantido e o resto das marcas sai.
 * Também entende o formato antigo, com listas em "•".
 */
export function blocosDaResposta(resposta: string): BlocoDaResposta[] {
  const blocos: BlocoDaResposta[] = [];
  let atual: BlocoDaResposta | null = null;
  for (const bruta of resposta.replace(/\r\n?/g, "\n").split("\n")) {
    const linha = bruta.replace(/^[ \t]*#{1,6}[ \t]+/, "").trim();
    if (!linha) {
      atual = null;
      continue;
    }
    const semOrdem = ITEM_SEM_ORDEM.exec(linha);
    const numerado = semOrdem ? null : ITEM_NUMERADO.exec(linha);
    const item = semOrdem ?? numerado;
    if (item) {
      const ordenada = !!numerado;
      if (atual?.tipo !== "lista" || atual.ordenada !== ordenada) {
        atual = { tipo: "lista", ordenada, itens: [] };
        blocos.push(atual);
      }
      atual.itens.push(trechos(item[1]));
    } else if (atual?.tipo === "paragrafo") {
      atual.linhas.push(trechos(linha));
    } else {
      atual = { tipo: "paragrafo", linhas: [trechos(linha)] };
      blocos.push(atual);
    }
  }
  return blocos;
}
