import type { OrigemAtraso, PrioridadeAlerta, StatusAluno } from "./types";

// Datas e horários: a API grava e devolve horários em UTC sem indicar o
// fuso ("2026-10-29 13:45:00", padrão do Supabase). Antes o site lia isso
// como horário local: tudo aparecia 3 horas adiantado (o código de vínculo
// "valia até" 3 h depois do que valia de verdade) e o que foi lançado
// depois das 21h aparecia no dia seguinte. Agora esses valores são lidos
// como UTC e mostrados no fuso da escola, independente do fuso do
// computador de quem abre o site.
export const FUSO_ESCOLA = "America/Sao_Paulo";

const SO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORARIO_SEM_FUSO = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)(\.\d+)?$/;

/** Converte um horário da API em Date (UTC quando vier sem fuso). */
export function lerHorarioApi(valor: string): Date | null {
  const semFuso = HORARIO_SEM_FUSO.exec(valor.trim());
  const texto = semFuso
    ? `${semFuso[1]}T${semFuso[2]}${semFuso[3] ? semFuso[3].slice(0, 4) : ""}Z`
    : valor.trim();
  const data = new Date(texto);
  return Number.isNaN(data.getTime()) ? null : data;
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "-";
  // Só a data (dia de calendário da escola): não passa por fuso nenhum.
  if (SO_DATA.test(iso)) {
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  const data = lerHorarioApi(iso);
  if (!data) return iso;
  return data.toLocaleDateString("pt-BR", { timeZone: FUSO_ESCOLA });
}

/** Só a hora ("10:42") no fuso da escola - presenças do dia. */
export function formatarHora(iso: string | null | undefined): string {
  if (!iso) return "-";
  const data = lerHorarioApi(iso);
  if (!data) return iso;
  return data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO_ESCOLA });
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return "-";
  const data = lerHorarioApi(iso);
  if (!data) return iso;
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: FUSO_ESCOLA });
}

/** "AAAA-MM-DD HH:MM" no horário da escola - formato que a API aceita em dta_atraso/dta_saida. */
export function horarioLocalEscola(valorApi: string): string | null {
  const data = lerHorarioApi(valorApi);
  if (!data) return null;
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_ESCOLA, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(data);
  const p = (tipo: string) => partes.find((x) => x.type === tipo)?.value ?? "";
  return `${p("year")}-${p("month")}-${p("day")} ${p("hour")}:${p("minute")}`;
}

/** Data de hoje (AAAA-MM-DD) no calendário da escola. */
export function hojeNaEscola(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_ESCOLA, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** "1 aluno", "3 alunos": o número com a palavra no singular ou no plural. */
export function plural(n: number, singular: string, pluralizado: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? singular : pluralizado}`;
}

/** Data por extenso no calendário da escola, ex.: "quarta-feira, 18 de novembro". */
export function dataPorExtenso(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO_ESCOLA, weekday: "long", day: "numeric", month: "long" }).format(agora);
}

// Partículas que ficam em minúsculas no meio do nome ("Ana da Silva").
// Mesma lista de PALAVRAS_MINUSCULAS_NOME na API (helpers/catalogoEscolas.php).
const PARTICULAS_NOME = new Set(["de", "da", "do", "das", "dos", "e", "em", "na", "no", "nas", "nos", "a", "o", "as", "os", "ao", "aos", "com"]);
// Numerais romanos depois do primeiro nome ficam em maiúsculas ("Pedro Souza II").
const ROMANOS = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/;

function capitalizar(parte: string): string {
  return parte.charAt(0).toLocaleUpperCase("pt-BR") + parte.slice(1);
}

/**
 * Nome do aluno para mostrar na tela: a API guarda em maiúsculas
 * ("MARIA DA SILVA D'ÁVILA"); aqui vira "Maria da Silva D'Ávila". Só de
 * exibição: busca, comparação e o que vai para a API usam o valor original.
 */
export function nomeDeExibicao(nome: string | null | undefined): string {
  if (!nome) return "";
  const palavras = nome.trim().toLocaleLowerCase("pt-BR").split(/\s+/).filter(Boolean);
  return palavras
    .map((palavra, i) => {
      if (i > 0 && PARTICULAS_NOME.has(palavra)) return palavra;
      if (i > 0 && ROMANOS.test(palavra)) return palavra.toUpperCase();
      // Hífen e apóstrofo começam outra parte com maiúscula: "Ana-Clara", "D'Ávila".
      return palavra.split(/(?<=[-'’])/).map(capitalizar).join("");
    })
    .join(" ");
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function classeBadgeStatus(status: StatusAluno): string {
  switch (status) {
    case "Crítico":
      return "badge badge--em-risco";
    case "Acima do limite":
      return "badge badge--alta";
    case "Perto do limite":
      return "badge badge--atencao";
    case "Regular":
      return "badge badge--regular";
    default:
      return "badge badge--neutral";
  }
}

export function classeBadgePrioridade(prioridade: PrioridadeAlerta): string {
  return `badge badge--${prioridade}`;
}

/** Prioridade como aparece na tela: a API manda "alta", "media" e "baixa". */
export function rotuloPrioridade(prioridade: PrioridadeAlerta): string {
  switch (prioridade) {
    case "alta":
      return "Alta";
    case "media":
      return "Média";
    case "baixa":
      return "Baixa";
    default:
      return prioridade;
  }
}

export function rotuloTipoAlerta(tipo: string): string {
  switch (tipo) {
    case "atrasos":
      return "Entradas atrasadas";
    case "saidas":
      return "Saídas antecipadas";
    default:
      return tipo;
  }
}

/** "22,5%" (ou "—" quando ainda não há dia de aula para calcular). */
export function formatarPercentual(valor: number | null | undefined, casas = 1): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  return `${valor.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas })}%`;
}

/** "+2,3 p.p." / "−1 p.p." - diferença entre duas porcentagens. */
export function formatarDeltaPontos(delta: number | null | undefined): string {
  if (delta === null || delta === undefined) return "";
  const sinal = delta > 0 ? "+" : delta < 0 ? "−" : "";
  return `${sinal}${Math.abs(delta).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.`;
}

/** "jan", "fev"... a partir de "AAAA-MM-01". */
export function nomeMesCurto(iso: string): string {
  const [ano, mes] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, 15)).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
}

/** "novembro de 2026" a partir de "AAAA-MM-01". */
export function nomeMesLongo(iso: string): string {
  const [ano, mes] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, 15)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** De onde veio a entrada atrasada: lançada, detectada pela presença do app ou aprovada do celular. */
export function rotuloOrigemAtraso(origem: OrigemAtraso | null | undefined): string {
  switch (origem) {
    case "presenca":
      return "Pela presença do app";
    case "ocorrencia":
      return "Enviada pelo celular do aluno";
    default:
      return "Lançada pela coordenação";
  }
}

export function formatarCpf(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length !== 11) return digitos;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatarTelefone(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos;
}

/** Gera e baixa um CSV no navegador (sem dependências) - usado em Relatórios. */
export function baixarCsv(nomeArquivo: string, cabecalhos: string[], linhas: (string | number)[][]): void {
  const escapar = (valor: string | number) => {
    const texto = String(valor ?? "");
    return /[",\n;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const conteudo = [cabecalhos, ...linhas].map((linha) => linha.map(escapar).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + conteudo], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
