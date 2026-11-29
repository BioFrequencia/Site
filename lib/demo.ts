/**
 * A demonstração pública (/demo): uma escola fictícia guardada só na
 * memória do navegador. Nada aqui fala com a API, lê a sessão ou o
 * endereço do servidor - o ESLint (eslint.config.mjs) proíbe que estes
 * arquivos importem lib/api, lib/auth, lib/sessao ou lib/config. Recarregar
 * a página volta ao começo.
 *
 * As regras imitam as do sistema de verdade (ver Como funciona), de um
 * jeito simplificado: dia de aula é de segunda a sexta (sem feriados), a
 * janela é de 30 dias e o limite é a porcentagem de dias de aula com
 * ocorrência. Funções puras, testadas em lib/demo.test.ts.
 */
import { hojeNaEscola } from "./format.ts";
import type { PrioridadeAlerta, StatusAluno } from "./types.ts";

export const ESCOLA_DEMO = "Escola Estadual Exemplo";

export const REGRAS_DEMO = {
  toleranciaMinutos: 10,
  limitePercentual: 20,
  minimoOcorrencias: 3,
  janelaDias: 30,
  /** A família recebe no máximo um aviso de limite por tipo nesse intervalo. */
  intervaloAvisoDias: 7,
} as const;

export type RegrasDemo = typeof REGRAS_DEMO;
export type TipoRegistroDemo = "atraso" | "saida";
export type CanalDemo = "whatsapp" | "email";

export interface TurmaDemo {
  id: number;
  nome: string;
  periodo: "Manhã" | "Tarde";
  inicio: string;
  fim: string;
}

export interface ResponsavelDemo {
  nome: string;
  parentesco: string;
  canal: CanalDemo;
  /** Contato visivelmente falso: DDD 00 ou domínio .invalid. */
  contato: string;
}

export interface AlunoDemo {
  id: number;
  nome: string;
  idTurma: number;
  responsavel: ResponsavelDemo;
}

export interface RegistroDemo {
  id: number;
  idAluno: number;
  tipo: TipoRegistroDemo;
  data: string;
  hora: string;
  motivo: string | null;
}

export interface AvisoDemo {
  id: number;
  idAluno: number;
  /** "registro": o aviso de cada ocorrência; "limite": passou do limite da escola. */
  tipo: "registro" | "limite";
  tipoRegistro: TipoRegistroDemo;
  canal: CanalDemo;
  para: string;
  texto: string;
  data: string;
  hora: string;
}

export interface EstadoDemo {
  /** O "hoje" da demonstração: o dia de aula mais recente. */
  hoje: string;
  turmas: TurmaDemo[];
  alunos: AlunoDemo[];
  registros: RegistroDemo[];
  avisos: AvisoDemo[];
  proximoId: number;
}

export interface Situacao {
  status: StatusAluno;
  /** null: abaixo de metade do limite (sem alerta). */
  prioridade: PrioridadeAlerta | null;
  ocorrencias: number;
  taxa: number | null;
}

export interface IndicadoresDemo {
  diasLetivos: number;
  atrasos: Situacao;
  saidas: Situacao;
  /** A pior das duas situações. */
  status: StatusAluno;
}

// ---------------------------------------------------------------------------
// Datas (AAAA-MM-DD, sempre em UTC para não depender do fuso de quem abre)

function paraData(data: string): Date {
  return new Date(`${data}T12:00:00Z`);
}

export function somarDias(data: string, dias: number): string {
  const d = paraData(data);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function ehDiaDeAula(data: string): boolean {
  const semana = paraData(data).getUTCDay();
  return semana !== 0 && semana !== 6;
}

/** O próprio dia, se for de aula; senão, a sexta-feira anterior. */
export function diaDeAulaMaisRecente(data: string): string {
  let dia = data;
  while (!ehDiaDeAula(dia)) dia = somarDias(dia, -1);
  return dia;
}

/** Os dias de aula da janela que termina em "hoje" (do mais recente ao mais antigo). */
export function diasDeAulaNaJanela(hoje: string, janelaDias: number = REGRAS_DEMO.janelaDias): string[] {
  const dias: string[] = [];
  for (let i = 0; i < janelaDias; i++) {
    const dia = somarDias(hoje, -i);
    if (ehDiaDeAula(dia)) dias.push(dia);
  }
  return dias;
}

function minutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

function paraHora(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Situação do aluno e alertas

/**
 * Baixa (perto): metade do limite. Média: o limite, com o mínimo de
 * ocorrências - a família é avisada. Alta (crítico): o dobro do limite.
 */
export function calcularSituacao(ocorrencias: number, diasLetivos: number, regras: RegrasDemo = REGRAS_DEMO): Situacao {
  if (diasLetivos <= 0) return { status: "Sem dias de aula", prioridade: null, ocorrencias, taxa: null };
  const taxa = (ocorrencias / diasLetivos) * 100;
  const limite = regras.limitePercentual;
  const minimo = ocorrencias >= regras.minimoOcorrencias;
  if (minimo && taxa >= limite * 2) return { status: "Crítico", prioridade: "alta", ocorrencias, taxa };
  if (minimo && taxa >= limite) return { status: "Acima do limite", prioridade: "media", ocorrencias, taxa };
  if (ocorrencias > 0 && taxa >= limite / 2) return { status: "Perto do limite", prioridade: "baixa", ocorrencias, taxa };
  return { status: "Regular", prioridade: null, ocorrencias, taxa };
}

const PESO_STATUS: Record<StatusAluno, number> = {
  "Sem dias de aula": 0,
  Regular: 1,
  "Perto do limite": 2,
  "Acima do limite": 3,
  Crítico: 4,
};

/** A família é avisada a partir do limite (prioridade média ou alta). */
export function avisaFamilia(situacao: Situacao): boolean {
  return situacao.prioridade === "media" || situacao.prioridade === "alta";
}

export function indicadoresDoAluno(estado: EstadoDemo, idAluno: number): IndicadoresDemo {
  const dias = new Set(diasDeAulaNaJanela(estado.hoje));
  const doAluno = estado.registros.filter((r) => r.idAluno === idAluno && dias.has(r.data));
  const atrasos = calcularSituacao(doAluno.filter((r) => r.tipo === "atraso").length, dias.size);
  const saidas = calcularSituacao(doAluno.filter((r) => r.tipo === "saida").length, dias.size);
  const status = PESO_STATUS[atrasos.status] >= PESO_STATUS[saidas.status] ? atrasos.status : saidas.status;
  return { diasLetivos: dias.size, atrasos, saidas, status };
}

export interface AlertaDemo {
  aluno: AlunoDemo;
  turma: TurmaDemo;
  tipo: TipoRegistroDemo;
  situacao: Situacao;
}

const PESO_PRIORIDADE: Record<PrioridadeAlerta, number> = { alta: 3, media: 2, baixa: 1 };

/** Quem está perto ou acima do limite, da prioridade mais alta para a mais baixa. */
export function alertasDaDemo(estado: EstadoDemo): AlertaDemo[] {
  const alertas: AlertaDemo[] = [];
  for (const aluno of estado.alunos) {
    const turma = turmaDoAluno(estado, aluno);
    const indicadores = indicadoresDoAluno(estado, aluno.id);
    for (const tipo of ["atraso", "saida"] as const) {
      const situacao = tipo === "atraso" ? indicadores.atrasos : indicadores.saidas;
      if (situacao.prioridade) alertas.push({ aluno, turma, tipo, situacao });
    }
  }
  return alertas.sort(
    (a, b) =>
      PESO_PRIORIDADE[b.situacao.prioridade!] - PESO_PRIORIDADE[a.situacao.prioridade!] ||
      (b.situacao.taxa ?? 0) - (a.situacao.taxa ?? 0) ||
      a.aluno.nome.localeCompare(b.aluno.nome, "pt-BR")
  );
}

export interface ResumoDemo {
  alunos: number;
  turmas: number;
  diasLetivos: number;
  atrasos: number;
  saidas: number;
  registrosHoje: number;
  alertas: number;
  avisos: number;
  /** Dias de aula sem entrada atrasada, somando todos os alunos (0 a 100). */
  pontualidade: number | null;
}

export function resumoDaDemo(estado: EstadoDemo): ResumoDemo {
  const dias = new Set(diasDeAulaNaJanela(estado.hoje));
  const naJanela = estado.registros.filter((r) => dias.has(r.data));
  const atrasos = naJanela.filter((r) => r.tipo === "atraso").length;
  const possiveis = estado.alunos.length * dias.size;
  return {
    alunos: estado.alunos.length,
    turmas: estado.turmas.length,
    diasLetivos: dias.size,
    atrasos,
    saidas: naJanela.length - atrasos,
    registrosHoje: estado.registros.filter((r) => r.data === estado.hoje).length,
    alertas: new Set(alertasDaDemo(estado).map((a) => a.aluno.id)).size,
    avisos: estado.avisos.length,
    pontualidade: possiveis > 0 ? ((possiveis - atrasos) / possiveis) * 100 : null,
  };
}

export function turmaDoAluno(estado: EstadoDemo, aluno: AlunoDemo): TurmaDemo {
  return estado.turmas.find((t) => t.id === aluno.idTurma) ?? estado.turmas[0];
}

export function alunosDaTurma(estado: EstadoDemo, idTurma: number): AlunoDemo[] {
  return estado.alunos.filter((a) => a.idTurma === idTurma).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Do mais recente ao mais antigo. */
export function registrosDoAluno(estado: EstadoDemo, idAluno: number): RegistroDemo[] {
  return estado.registros
    .filter((r) => r.idAluno === idAluno)
    .sort((a, b) => b.data.localeCompare(a.data) || b.hora.localeCompare(a.hora) || b.id - a.id);
}

export function avisosDoAluno(estado: EstadoDemo, idAluno: number): AvisoDemo[] {
  return estado.avisos.filter((a) => a.idAluno === idAluno).sort((a, b) => b.id - a.id);
}

/**
 * Quem está a um registro do limite de entradas atrasadas (e ainda não
 * tem entrada atrasada hoje): a sugestão para ver o alerta acontecer.
 */
export function alunoPertoDoLimite(estado: EstadoDemo): AlunoDemo | null {
  const dias = diasDeAulaNaJanela(estado.hoje).length;
  for (const aluno of [...estado.alunos].sort((a, b) => a.id - b.id)) {
    const atual = indicadoresDoAluno(estado, aluno.id).atrasos;
    const jaHoje = estado.registros.some((r) => r.idAluno === aluno.id && r.tipo === "atraso" && r.data === estado.hoje);
    if (!jaHoje && !avisaFamilia(atual) && avisaFamilia(calcularSituacao(atual.ocorrencias + 1, dias))) return aluno;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Mensagens que seriam enviadas às famílias (só mostradas, nunca enviadas)

const NOME_TIPO: Record<TipoRegistroDemo, { um: string; varios: string }> = {
  atraso: { um: "uma entrada atrasada", varios: "entradas atrasadas" },
  saida: { um: "uma saída antecipada", varios: "saídas antecipadas" },
};

function dataCurta(data: string): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

function primeiroNome(nome: string): string {
  return nome.split(" ")[0];
}

export function mensagemDoRegistro(aluno: AlunoDemo, registro: RegistroDemo): string {
  const motivo = registro.motivo ? ` Motivo informado: ${registro.motivo}.` : "";
  return (
    `Olá, ${primeiroNome(aluno.responsavel.nome)}. A ${ESCOLA_DEMO} informa que ${aluno.nome} teve ` +
    `${NOME_TIPO[registro.tipo].um} hoje (${dataCurta(registro.data)}), às ${registro.hora}.${motivo} ` +
    "Em caso de dúvida, fale com a coordenação."
  );
}

export function mensagemDoLimite(aluno: AlunoDemo, tipo: TipoRegistroDemo, situacao: Situacao, regras: RegrasDemo = REGRAS_DEMO): string {
  const taxa = Math.round(situacao.taxa ?? 0);
  return (
    `Olá, ${primeiroNome(aluno.responsavel.nome)}. ${aluno.nome} teve ${situacao.ocorrencias} ${NOME_TIPO[tipo].varios} ` +
    `nos últimos ${regras.janelaDias} dias (${taxa}% dos dias de aula), acima do limite de ${regras.limitePercentual}% ` +
    `combinado pela ${ESCOLA_DEMO}. A coordenação gostaria de conversar com a família.`
  );
}

// ---------------------------------------------------------------------------
// Registrar uma entrada atrasada ou saída antecipada (só na memória)

export interface PedidoRegistroDemo {
  idAluno: number;
  tipo: TipoRegistroDemo;
  hora: string;
  motivo: string | null;
}

export type ResultadoRegistroDemo =
  | {
      ok: true;
      estado: EstadoDemo;
      registro: RegistroDemo;
      antes: Situacao;
      depois: Situacao;
      /** Os avisos que esse registro geraria para a família. */
      avisos: AvisoDemo[];
    }
  | { ok: false; erro: string };

/** O horário que o formulário já traz: 25 minutos depois do início, ou 1h30 antes do fim. */
export function horarioSugerido(turma: TurmaDemo, tipo: TipoRegistroDemo): string {
  return tipo === "atraso" ? paraHora(minutos(turma.inicio) + 25) : paraHora(minutos(turma.fim) - 90);
}

/** O mesmo que a API confere: horário da turma, tolerância e um registro de cada tipo por dia. */
export function validarRegistro(estado: EstadoDemo, pedido: PedidoRegistroDemo, regras: RegrasDemo = REGRAS_DEMO): string | null {
  const aluno = estado.alunos.find((a) => a.id === pedido.idAluno);
  if (!aluno) return "Escolha um aluno.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(pedido.hora)) return "Informe o horário no formato HH:MM.";
  const turma = turmaDoAluno(estado, aluno);
  const hora = minutos(pedido.hora);
  if (hora <= minutos(turma.inicio) || hora >= minutos(turma.fim)) {
    return `Fora do horário da turma ${turma.nome} (${turma.inicio} às ${turma.fim}).`;
  }
  if (pedido.tipo === "atraso") {
    const limite = minutos(turma.inicio) + regras.toleranciaMinutos;
    if (hora <= limite) {
      return `Até ${paraHora(limite)} ainda é a tolerância de ${regras.toleranciaMinutos} minutos: não conta como entrada atrasada.`;
    }
  }
  const repetido = estado.registros.some((r) => r.idAluno === aluno.id && r.tipo === pedido.tipo && r.data === estado.hoje);
  if (repetido) return `${aluno.nome} já tem ${NOME_TIPO[pedido.tipo].um} hoje: no máximo um registro de cada tipo por dia.`;
  return null;
}

export function registrarNaDemo(estado: EstadoDemo, pedido: PedidoRegistroDemo, regras: RegrasDemo = REGRAS_DEMO): ResultadoRegistroDemo {
  const erro = validarRegistro(estado, pedido, regras);
  if (erro) return { ok: false, erro };
  const aluno = estado.alunos.find((a) => a.id === pedido.idAluno)!;
  const antes = situacaoDoTipo(estado, aluno.id, pedido.tipo);

  let proximoId = estado.proximoId;
  const registro: RegistroDemo = {
    id: proximoId++,
    idAluno: aluno.id,
    tipo: pedido.tipo,
    data: estado.hoje,
    hora: pedido.hora,
    motivo: pedido.motivo?.trim() || null,
  };
  const comRegistro: EstadoDemo = { ...estado, registros: [...estado.registros, registro] };
  const depois = situacaoDoTipo(comRegistro, aluno.id, pedido.tipo);

  const novoAviso = (tipo: AvisoDemo["tipo"], texto: string): AvisoDemo => ({
    id: proximoId++,
    idAluno: aluno.id,
    tipo,
    tipoRegistro: pedido.tipo,
    canal: aluno.responsavel.canal,
    para: `${aluno.responsavel.nome} (${aluno.responsavel.parentesco})`,
    texto,
    data: estado.hoje,
    hora: pedido.hora,
  });
  const avisos = [novoAviso("registro", mensagemDoRegistro(aluno, registro))];
  const inicioIntervalo = somarDias(estado.hoje, -(regras.intervaloAvisoDias - 1));
  const avisadoHaPouco = estado.avisos.some(
    (a) => a.idAluno === aluno.id && a.tipo === "limite" && a.tipoRegistro === pedido.tipo && a.data >= inicioIntervalo
  );
  if (avisaFamilia(depois) && !avisadoHaPouco) {
    avisos.push(novoAviso("limite", mensagemDoLimite(aluno, pedido.tipo, depois, regras)));
  }

  return {
    ok: true,
    estado: { ...comRegistro, avisos: [...estado.avisos, ...avisos], proximoId },
    registro,
    antes,
    depois,
    avisos,
  };
}

function situacaoDoTipo(estado: EstadoDemo, idAluno: number, tipo: TipoRegistroDemo): Situacao {
  const indicadores = indicadoresDoAluno(estado, idAluno);
  return tipo === "atraso" ? indicadores.atrasos : indicadores.saidas;
}

// ---------------------------------------------------------------------------
// A escola fictícia

const TURMAS: TurmaDemo[] = [
  { id: 1, nome: "6º ano A", periodo: "Manhã", inicio: "07:00", fim: "12:20" },
  { id: 2, nome: "8º ano B", periodo: "Manhã", inicio: "07:00", fim: "12:20" },
  { id: 3, nome: "1ª série C", periodo: "Tarde", inicio: "13:00", fim: "18:20" },
];

const MOTIVOS = ["Trânsito", "Consulta médica", "Perdeu o ônibus", null];

/**
 * Quantas ocorrências cada aluno tem na janela. "pertoDoLimite" fica a um
 * registro de passar o limite, "acima" e "critico" já passaram - calculados
 * pelos dias de aula da janela, que variam de 20 a 22.
 */
type Quantidade = number | "pertoDoLimite" | "acima" | "critico";

const ALUNOS: {
  nome: string;
  turma: number;
  atrasos: Quantidade;
  saidas: number;
  canal: CanalDemo;
  parentesco: string;
  responsavel: string;
}[] = [
  { nome: "Ana Exemplo", turma: 1, atrasos: 0, saidas: 0, canal: "whatsapp", parentesco: "mãe", responsavel: "Marta Exemplo" },
  { nome: "Bruno Fictício", turma: 1, atrasos: "pertoDoLimite", saidas: 0, canal: "whatsapp", parentesco: "pai", responsavel: "Paulo Fictício" },
  { nome: "Carla Demonstração", turma: 1, atrasos: 1, saidas: 0, canal: "email", parentesco: "mãe", responsavel: "Sônia Demonstração" },
  { nome: "Davi Simulado", turma: 1, atrasos: "critico", saidas: 1, canal: "whatsapp", parentesco: "avó", responsavel: "Rosa Simulado" },
  { nome: "Elisa Modelo", turma: 1, atrasos: "acima", saidas: 0, canal: "email", parentesco: "mãe", responsavel: "Teresa Modelo" },
  { nome: "Fábio Amostra", turma: 1, atrasos: 0, saidas: 3, canal: "whatsapp", parentesco: "pai", responsavel: "Vítor Amostra" },
  { nome: "Gabriela Teste", turma: 2, atrasos: 2, saidas: 0, canal: "whatsapp", parentesco: "mãe", responsavel: "Lúcia Teste" },
  { nome: "Heitor Exemplo", turma: 2, atrasos: 0, saidas: 1, canal: "email", parentesco: "tio", responsavel: "Raul Exemplo" },
  { nome: "Isabela Fictícia", turma: 2, atrasos: 1, saidas: 0, canal: "whatsapp", parentesco: "mãe", responsavel: "Beatriz Fictícia" },
  { nome: "João Simulado", turma: 2, atrasos: 0, saidas: 0, canal: "whatsapp", parentesco: "pai", responsavel: "Otávio Simulado" },
  { nome: "Karina Modelo", turma: 2, atrasos: 3, saidas: 0, canal: "email", parentesco: "mãe", responsavel: "Helena Modelo" },
  { nome: "Lucas Amostra", turma: 2, atrasos: 0, saidas: 0, canal: "whatsapp", parentesco: "avô", responsavel: "Jorge Amostra" },
  { nome: "Marina Demonstração", turma: 3, atrasos: 1, saidas: 1, canal: "whatsapp", parentesco: "mãe", responsavel: "Cecília Demonstração" },
  { nome: "Nicolas Teste", turma: 3, atrasos: 0, saidas: 0, canal: "email", parentesco: "pai", responsavel: "Mauro Teste" },
  { nome: "Olívia Exemplo", turma: 3, atrasos: 2, saidas: 0, canal: "whatsapp", parentesco: "mãe", responsavel: "Irene Exemplo" },
  { nome: "Pedro Fictício", turma: 3, atrasos: 0, saidas: 2, canal: "whatsapp", parentesco: "pai", responsavel: "Tiago Fictício" },
  { nome: "Rafaela Simulada", turma: 3, atrasos: 0, saidas: 0, canal: "email", parentesco: "mãe", responsavel: "Laura Simulada" },
  { nome: "Samuel Modelo", turma: 3, atrasos: 1, saidas: 0, canal: "whatsapp", parentesco: "tia", responsavel: "Vera Modelo" },
];

function quantidade(valor: Quantidade, diasLetivos: number, regras: RegrasDemo): number {
  const limite = (regras.limitePercentual / 100) * diasLetivos;
  if (valor === "pertoDoLimite") return Math.max(regras.minimoOcorrencias - 1, Math.ceil(limite) - 1);
  if (valor === "acima") return Math.max(regras.minimoOcorrencias, Math.ceil(limite) + 1);
  if (valor === "critico") return Math.ceil(limite * 2) + 1;
  return valor;
}

/** A escola fictícia, com o histórico dos últimos 30 dias até o dia de aula mais recente. */
export function estadoInicialDemo(agora: Date = new Date(), regras: RegrasDemo = REGRAS_DEMO): EstadoDemo {
  const hoje = diaDeAulaMaisRecente(hojeNaEscola(agora));
  const dias = diasDeAulaNaJanela(hoje, regras.janelaDias);
  let proximoId = 1;
  const registros: RegistroDemo[] = [];
  const avisos: AvisoDemo[] = [];

  const alunos: AlunoDemo[] = ALUNOS.map((modelo, i) => {
    const numero = String(i + 1).padStart(2, "0");
    return {
      id: i + 1,
      nome: modelo.nome,
      idTurma: modelo.turma,
      responsavel: {
        nome: modelo.responsavel,
        parentesco: modelo.parentesco,
        canal: modelo.canal,
        contato: modelo.canal === "whatsapp" ? `(00) 90000-00${numero}` : `familia${numero}@exemplo.invalid`,
      },
    };
  });

  alunos.forEach((aluno, i) => {
    const modelo = ALUNOS[i];
    const turma = TURMAS.find((t) => t.id === aluno.idTurma)!;
    // Hoje (índice 0) fica livre para quem visita registrar; os outros dias
    // se espalham pela janela, um passo diferente para cada aluno.
    const gerar = (tipo: TipoRegistroDemo, total: number) => {
      const passo = 1 + ((i + (tipo === "saida" ? 2 : 0)) % 3);
      const usados = new Set<number>();
      for (let k = 0; usados.size < Math.min(total, dias.length - 1); k++) {
        let indice = 1 + ((i + k * passo) % (dias.length - 1));
        while (usados.has(indice)) indice = 1 + (indice % (dias.length - 1));
        usados.add(indice);
      }
      for (const indice of [...usados].sort((a, b) => b - a)) {
        const desvio = (i * 7 + indice * 5) % 30;
        registros.push({
          id: proximoId++,
          idAluno: aluno.id,
          tipo,
          data: dias[indice],
          hora: tipo === "atraso" ? paraHora(minutos(turma.inicio) + regras.toleranciaMinutos + 5 + desvio) : paraHora(minutos(turma.fim) - 60 - desvio * 2),
          motivo: MOTIVOS[(i + indice) % MOTIVOS.length],
        });
      }
    };
    gerar("atraso", quantidade(modelo.atrasos, dias.length, regras));
    gerar("saida", modelo.saidas);
  });

  const estado: EstadoDemo = { hoje, turmas: TURMAS, alunos, registros, avisos, proximoId };

  // Quem já passou do limite recebeu o aviso no dia em que passou.
  for (const aluno of alunos) {
    for (const tipo of ["atraso", "saida"] as const) {
      const situacao = situacaoDoTipo(estado, aluno.id, tipo);
      if (!avisaFamilia(situacao)) continue;
      const doTipo = registrosDoAluno(estado, aluno.id).filter((r) => r.tipo === tipo);
      const ultimo = doTipo[0];
      avisos.push({
        id: estado.proximoId++,
        idAluno: aluno.id,
        tipo: "limite",
        tipoRegistro: tipo,
        canal: aluno.responsavel.canal,
        para: `${aluno.responsavel.nome} (${aluno.responsavel.parentesco})`,
        texto: mensagemDoLimite(aluno, tipo, situacao, regras),
        data: ultimo.data,
        hora: ultimo.hora,
      });
    }
  }
  return estado;
}
