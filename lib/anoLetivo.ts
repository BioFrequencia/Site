import type { DestinoAnoLetivo, PedidoEncerramento, TurmaDoAnoLetivo } from "./types";

/**
 * O valor do <select> de destino: "manter", "concluiu", "transferido",
 * "abandonou", "turma-12", "" (a gestão ainda não escolheu) ou, só para um
 * aluno, "repete" (repetiu o ano e fica na turma) e "repete-turma-12"
 * (repetiu e vai para outra turma da mesma série).
 */
export type ValorDestino = string;

const SAIDAS = new Set(["concluiu", "transferido", "abandonou"]);

export function doValor(valor: ValorDestino): DestinoAnoLetivo {
  if (valor === "repete") return "manter";
  const semRepete = valor.startsWith("repete-") ? valor.slice(7) : valor;
  return semRepete.startsWith("turma-") ? Number(semRepete.slice(6)) : (semRepete as Exclude<DestinoAnoLetivo, number>);
}

const repetiu = (valor: ValorDestino) => valor === "repete" || valor.startsWith("repete-");

/** O valor inicial do select de uma turma: a sugestão da API, ou "ficam" quando ela não sabe. */
export function valorDaSugestao(sugestao: TurmaDoAnoLetivo["sugestao"]): ValorDestino {
  if (!sugestao || sugestao.destino === null) return "manter";
  return typeof sugestao.destino === "number" ? `turma-${sugestao.destino}` : sugestao.destino;
}

// ------------------------------------------------------------------ ordem das séries
// A mesma regra da API (helpers/anoLetivo.php: serieDaTurma e erroNaOrdemDasSeries):
// a tela só oferece o que a API aceita.

export interface SerieDaTurma {
  serie: number;
  letra: string | null;
  nivel: "EF" | "EM" | null;
}

const PADRAO_SERIE = /^(\d{1,2})\s*([º°ª]|[oa](?=\s*(?:ano|s[ée]rie)\b))?\s*(ano|s[ée]rie)?\s*(?:(em|ef|e\.m\.?|e\.f\.?)\s*)?(?:-\s*)?([a-z])?$/u;

/** A série e a letra lidas do nome da turma ("6º ano C", "1ª série A", "1A"); sem série no começo ("Sala Azul"): null. */
export function serieDaTurma(nome: string): SerieDaTurma | null {
  const texto = nome.replace(/\s+/gu, " ").trim().toLowerCase();
  const m = PADRAO_SERIE.exec(texto);
  if (!m) return null;
  const serie = Number(m[1]);
  if (serie < 1 || serie > 9) return null;
  const ordinal = m[2] ?? "";
  const palavra = m[3] ?? "";
  const explicito = (m[4] ?? "").replace(/\./g, "");
  let nivel: SerieDaTurma["nivel"] = null;
  if (explicito) nivel = explicito.toUpperCase() as "EF" | "EM";
  else if (palavra === "ano" || ["º", "°", "o"].includes(ordinal)) nivel = "EF";
  else if (palavra || ["ª", "a"].includes(ordinal)) nivel = "EM";
  return { serie, letra: m[5] ? m[5].toUpperCase() : null, nivel };
}

const etapasCompativeis = (a: SerieDaTurma["nivel"], b: SerieDaTurma["nivel"]) => a === null || b === null || a === b;

/** A série + 1 na mesma etapa, ou, do 9º ano, a 1ª série do Ensino Médio (nunca o 1º ano do Fundamental). Use as séries de seriesDaEscola. */
export function eSerieSeguinte(origem: SerieDaTurma, destino: SerieDaTurma): boolean {
  if (destino.serie === origem.serie + 1 && etapasCompativeis(origem.nivel, destino.nivel)) return true;
  return origem.serie === 9 && origem.nivel !== "EM" && destino.serie === 1 && destino.nivel === "EM";
}

const eMesmaSerie = (a: SerieDaTurma, b: SerieDaTurma) => a.serie === b.serie && etapasCompativeis(a.nivel, b.nivel);

/** 9º ano; 3ª série (ou a maior do Médio que a escola tiver); sem a etapa no nome, a maior série da escola. */
export function eUltimaSerie(atual: SerieDaTurma, series: SerieDaTurma[]): boolean {
  if (atual.nivel === "EF") return atual.serie === 9;
  let maior = atual.nivel === "EM" ? 3 : 0;
  for (const outra of series) {
    if (atual.nivel === null || outra.nivel === "EM") maior = Math.max(maior, outra.serie);
  }
  return atual.serie >= maior;
}

/** Pode marcar "concluiu": na última série ou quando a escola não tem nenhuma série depois desta (a que vai só até o 5º ano). */
export function podeConcluir(atual: SerieDaTurma, series: SerieDaTurma[]): boolean {
  if (eUltimaSerie(atual, series)) return true;
  return !series.some(
    (outra) => eSerieSeguinte(atual, outra) || (outra.serie > atual.serie && etapasCompativeis(atual.nivel, outra.nivel))
  );
}

type TurmaComNome = Pick<TurmaDoAnoLetivo, "id_sala" | "nome_sala">;

/**
 * O destino segue a ordem das séries? Quem passou: só a série seguinte, e
 * fica na turma só se a escola não tem a série seguinte. Quem repetiu: a
 * mesma série ou fica. "concluiu": só da última série. Sem série no nome
 * da turma (de origem ou de destino), vale.
 */
export function destinoNaOrdem(idOrigem: number, destino: DestinoAnoLetivo, repetiuOAno: boolean, turmas: TurmaComNome[]): boolean {
  return destinoNaOrdemDasLidas(idOrigem, destino, repetiuOAno, seriesDaEscola(turmas));
}

/**
 * As séries lidas das turmas da escola, com a etapa vista pela escola toda:
 * sem 4º nem 5º ano e sem turma escrita como Médio ("série", "ª", "EM"), as
 * turmas de 1ª a 3ª ("1º ANO A", "3°A", "2A") são do Ensino Médio.
 */
export function seriesDaEscola(turmas: TurmaComNome[]): Map<number, SerieDaTurma> {
  const lidas = new Map<number, SerieDaTurma>();
  for (const turma of turmas) {
    const lida = serieDaTurma(turma.nome_sala);
    if (lida) lidas.set(turma.id_sala, lida);
  }
  const series = [...lidas.values()];
  if (series.some((lida) => lida.nivel === "EM" || lida.serie === 4 || lida.serie === 5)) return lidas;
  for (const [idSala, lida] of lidas) {
    if (lida.serie <= 3) lidas.set(idSala, { ...lida, nivel: "EM" });
  }
  return lidas;
}

function destinoNaOrdemDasLidas(idOrigem: number, destino: DestinoAnoLetivo, repetiuOAno: boolean, lidas: Map<number, SerieDaTurma>): boolean {
  const origem = lidas.get(idOrigem);
  if (!origem || destino === "transferido" || destino === "abandonou") return true;
  const alvo = destino === idOrigem ? "manter" : destino;
  if (alvo === "concluiu") return podeConcluir(origem, [...lidas.values()]);
  if (alvo === "manter") return repetiuOAno || ![...lidas.values()].some((lida) => eSerieSeguinte(origem, lida));
  const lida = lidas.get(alvo);
  if (!lida) return true;
  return repetiuOAno ? eMesmaSerie(origem, lida) : eSerieSeguinte(origem, lida);
}

export interface OpcoesDeDestino {
  /** As outras turmas que podem receber os alunos. */
  turmas: TurmaDoAnoLetivo[];
  manter: boolean;
  concluiu: boolean;
  /** Nota curta quando a série não pôde ser lida (na turma ou numa das turmas oferecidas). */
  aviso: string | null;
  /** A série da própria turma foi lida (sem ela, a tela mostra só o aviso, não a sugestão da API). */
  serieLida: boolean;
}

/** O que o select oferece para a turma (ou para quem repetiu, com repetiuOAno). */
export function opcoesDeDestino(turma: TurmaDoAnoLetivo, turmas: TurmaDoAnoLetivo[], repetiuOAno = false): OpcoesDeDestino {
  const lidas = seriesDaEscola(turmas);
  const vale = (destino: DestinoAnoLetivo) => destinoNaOrdemDasLidas(turma.id_sala, destino, repetiuOAno, lidas);
  const outras = turmas.filter((outra) => outra.id_sala !== turma.id_sala && vale(outra.id_sala));
  let aviso: string | null = null;
  if (!lidas.has(turma.id_sala)) {
    aviso = "Não deu para ler a série no nome desta turma: todas as turmas aparecem como destino. Confira antes de confirmar.";
  } else {
    const semSerie = outras.filter((outra) => !lidas.has(outra.id_sala)).map((outra) => outra.nome_sala);
    if (semSerie.length > 0) aviso = `Sem a série no nome, ${semSerie.join(", ")} aparece${semSerie.length > 1 ? "m" : ""} como destino: confira.`;
  }
  return {
    turmas: outras,
    manter: vale("manter"),
    concluiu: vale("concluiu"),
    aviso,
    serieLida: lidas.has(turma.id_sala),
  };
}

/** O valor inicial do select da turma: a sugestão, se segue a ordem das séries; senão, "" (a gestão escolhe). Turma sem alunos: "manter". */
export function valorInicialDaTurma(turma: TurmaDoAnoLetivo, turmas: TurmaDoAnoLetivo[]): ValorDestino {
  if (turma.alunos.length === 0) return "manter";
  const valor = valorDaSugestao(turma.sugestao);
  return destinoNaOrdem(turma.id_sala, doValor(valor), false, turmas) ? valor : "";
}

/** As turmas com alunos que seguem a turma e ainda sem destino escolhido (o encerramento espera por elas). */
export function turmasSemDestino(
  turmas: TurmaDoAnoLetivo[],
  destinos: Record<number, ValorDestino>,
  excecoes: Record<number, ValorDestino>
): string[] {
  return turmas
    .filter((turma) => !destinos[turma.id_sala] && turma.alunos.some((aluno) => !excecoes[aluno.id_aluno]))
    .map((turma) => turma.nome_sala);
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
      if (excecao && repetiu(excecao)) {
        repetem++;
        const destino = doValor(excecao);
        chega(typeof destino === "number" ? destino : turma.id_sala);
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

/** O pedido à API: só as turmas que mudam e as exceções escolhidas (quem repetiu vai como "reprovado"). */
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
        ...(repetiu(valor) ? { resultado: "reprovado" as const } : {}),
      })),
    encerrar_turmas_vazias: encerrarTurmasVazias,
  };
}
