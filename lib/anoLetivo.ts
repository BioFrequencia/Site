import type { DestinoAnoLetivo, PedidoEncerramento, TurmaDoAnoLetivo } from "./types";

/**
 * O valor do <select> de destino: "manter", "concluiu", "transferido",
 * "abandonou", "turma-12" ou, só para um aluno, "repete" (repetiu o ano e
 * fica na turma).
 */
export type ValorDestino = string;

const SAIDAS = new Set(["concluiu", "transferido", "abandonou"]);

export function doValor(valor: ValorDestino): DestinoAnoLetivo {
  if (valor === "repete") return "manter";
  return valor.startsWith("turma-") ? Number(valor.slice(6)) : (valor as Exclude<DestinoAnoLetivo, number>);
}

/** O valor inicial do select de uma turma: a sugestão da API, ou "ficam" quando ela não sabe. */
export function valorDaSugestao(sugestao: TurmaDoAnoLetivo["sugestao"]): ValorDestino {
  if (!sugestao || sugestao.destino === null) return "manter";
  return typeof sugestao.destino === "number" ? `turma-${sugestao.destino}` : sugestao.destino;
}

export interface ResumoDoEncerramento {
  movidos: number;
  repetem: number;
  saem: number;
  ficam: number;
  /** Turmas que tinham alunos e ficam sem nenhum (as que podem ser encerradas). */
  turmasVazias: string[];
}

/**
 * Para onde vão os alunos no fim do ano, contando as exceções por aluno -
 * o resumo que a gestão confere antes de confirmar. Mandar a turma para
 * ela mesma é o mesmo que ficar.
 */
export function resumoDoEncerramento(
  turmas: TurmaDoAnoLetivo[],
  destinos: Record<number, ValorDestino>,
  excecoes: Record<number, ValorDestino>
): ResumoDoEncerramento {
  let movidos = 0;
  let repetem = 0;
  let saem = 0;
  let ficam = 0;
  const depois = new Map<number, number>();
  const chega = (idSala: number) => depois.set(idSala, (depois.get(idSala) ?? 0) + 1);
  for (const turma of turmas) {
    for (const aluno of turma.alunos) {
      const excecao = excecoes[aluno.id_aluno];
      if (excecao === "repete") {
        repetem++;
        chega(turma.id_sala);
        continue;
      }
      const valor = excecao || destinos[turma.id_sala] || "manter";
      if (SAIDAS.has(valor)) {
        saem++;
        continue;
      }
      const destino = valor.startsWith("turma-") ? Number(valor.slice(6)) : turma.id_sala;
      if (destino === turma.id_sala) ficam++;
      else movidos++;
      chega(destino);
    }
  }
  const turmasVazias = turmas.filter((turma) => turma.alunos.length > 0 && !depois.get(turma.id_sala)).map((turma) => turma.nome_sala);
  return { movidos, repetem, saem, ficam, turmasVazias };
}

/** O pedido à API: só as turmas que mudam e as exceções escolhidas ("repete" vai como "reprovado"). */
export function pedidoDoEncerramento(
  turmas: TurmaDoAnoLetivo[],
  destinos: Record<number, ValorDestino>,
  excecoes: Record<number, ValorDestino>,
  anoNovo: number | undefined,
  encerrarTurmasVazias: boolean
): PedidoEncerramento {
  return {
    ...(anoNovo ? { ano_novo: anoNovo } : {}),
    turmas: turmas
      .filter((turma) => destinos[turma.id_sala] && destinos[turma.id_sala] !== "manter")
      .map((turma) => ({ id_sala: turma.id_sala, destino: doValor(destinos[turma.id_sala]) })),
    excecoes: Object.entries(excecoes)
      .filter(([, valor]) => valor)
      .map(([idAluno, valor]) => ({
        id_aluno: Number(idAluno),
        destino: doValor(valor),
        ...(valor === "repete" ? { resultado: "reprovado" as const } : {}),
      })),
    encerrar_turmas_vazias: encerrarTurmasVazias,
  };
}
