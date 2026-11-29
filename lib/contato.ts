/**
 * Contato comercial da página inicial (POST publico/contato.php na API):
 * um endpoint público, sem token. Por isso a chamada é um fetch próprio,
 * fora do cliente da API (lib/api.ts), que trata sessão expirada e a
 * barra de carregamento do painel.
 *
 * As regras dos campos são as mesmas da API, para o erro aparecer antes de
 * enviar; a API confere de novo. "site" é um campo-armadilha escondido:
 * pessoas não o veem nem o preenchem, robôs costumam preencher.
 */
import { CHAVE_API_URL_SALVA, apiUrlDoBuild, resolverApiUrl } from "./config.ts";

export interface DadosContato {
  nome: string;
  email: string;
  telefone: string;
  escola: string;
  cargo: string;
  mensagem: string;
  consentimento: boolean;
  /** Campo-armadilha: sempre vazio para quem é gente. */
  site: string;
}

export type CampoContato = Exclude<keyof DadosContato, "site">;

export const CONTATO_VAZIO: DadosContato = {
  nome: "",
  email: "",
  telefone: "",
  escola: "",
  cargo: "",
  mensagem: "",
  consentimento: false,
  site: "",
};

export const LIMITES_CONTATO = {
  nome: 120,
  email: 150,
  escola: 150,
  cargo: 80,
  mensagemMinimo: 10,
  mensagem: 2000,
} as const;

export const MENSAGEM_CONSENTIMENTO = "Para enviarmos uma resposta, aceite o uso dos seus dados para este contato.";
export const MENSAGEM_MUITAS_TENTATIVAS = "Recebemos muitas mensagens agora. Tente de novo mais tarde.";
export const MENSAGEM_SUCESSO = "Recebemos sua mensagem. A equipe do BioFrequência vai responder pelo e-mail informado.";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/** O primeiro problema do formulário, com o nome do campo, ou null. */
export function validarContato(dados: DadosContato): { campo: CampoContato; mensagem: string } | null {
  const nome = dados.nome.trim();
  if (nome.length < 2 || nome.length > LIMITES_CONTATO.nome) {
    return { campo: "nome", mensagem: `Nome: informe de 2 a ${LIMITES_CONTATO.nome} caracteres.` };
  }
  const email = dados.email.trim();
  if (!EMAIL_VALIDO.test(email) || email.length > LIMITES_CONTATO.email) {
    return { campo: "email", mensagem: "E-mail: informe um endereço válido, como nome@escola.sp.gov.br." };
  }
  const telefone = somenteDigitos(dados.telefone);
  if (telefone && (telefone.length < 10 || telefone.length > 11)) {
    return { campo: "telefone", mensagem: "Telefone: informe o DDD e o número (10 ou 11 dígitos), ou deixe em branco." };
  }
  if (dados.escola.trim().length > LIMITES_CONTATO.escola) {
    return { campo: "escola", mensagem: `Escola: use até ${LIMITES_CONTATO.escola} caracteres.` };
  }
  if (dados.cargo.trim().length > LIMITES_CONTATO.cargo) {
    return { campo: "cargo", mensagem: `Cargo: use até ${LIMITES_CONTATO.cargo} caracteres.` };
  }
  const mensagem = dados.mensagem.trim();
  if (mensagem.length < LIMITES_CONTATO.mensagemMinimo || mensagem.length > LIMITES_CONTATO.mensagem) {
    return {
      campo: "mensagem",
      mensagem: `Mensagem: escreva de ${LIMITES_CONTATO.mensagemMinimo} a ${LIMITES_CONTATO.mensagem} caracteres.`,
    };
  }
  if (dados.consentimento !== true) return { campo: "consentimento", mensagem: MENSAGEM_CONSENTIMENTO };
  return null;
}

/** O corpo do POST, no contrato da API (campos opcionais vazios vão como null). */
export function corpoDoContato(dados: DadosContato): Record<string, unknown> {
  const opcional = (valor: string) => valor.trim() || null;
  return {
    nome: dados.nome.trim(),
    email: dados.email.trim(),
    telefone: opcional(somenteDigitos(dados.telefone)),
    escola: opcional(dados.escola),
    cargo: opcional(dados.cargo),
    mensagem: dados.mensagem.trim(),
    consentimento: dados.consentimento === true,
    site: dados.site,
  };
}

export type ResultadoContato = { sucesso: true; mensagem: string } | { sucesso: false; mensagem: string; campo?: CampoContato };

/** Lê a resposta da API (status e JSON { sucesso, mensagem }) em algo para a tela. */
export function interpretarRespostaContato(status: number, json: { sucesso?: boolean; mensagem?: string } | null): ResultadoContato {
  const mensagem = typeof json?.mensagem === "string" && json.mensagem.trim() ? json.mensagem : null;
  if (status === 201 || (status >= 200 && status < 300 && json?.sucesso)) {
    return { sucesso: true, mensagem: mensagem ?? MENSAGEM_SUCESSO };
  }
  if (status === 429) return { sucesso: false, mensagem: mensagem ?? MENSAGEM_MUITAS_TENTATIVAS };
  if (status === 422 && mensagem) return { sucesso: false, mensagem };
  return {
    sucesso: false,
    mensagem: mensagem ?? `Não foi possível enviar agora (HTTP ${status}). Tente de novo em instantes.`,
  };
}

const TEMPO_LIMITE_MS = 70_000;

export async function enviarContato(dados: DadosContato): Promise<ResultadoContato> {
  const salva = typeof window === "undefined" ? null : window.localStorage.getItem(CHAVE_API_URL_SALVA);
  const base = resolverApiUrl(apiUrlDoBuild(process.env.NEXT_PUBLIC_API_URL), salva, process.env.NODE_ENV === "production");
  if (!base) {
    return { sucesso: false, mensagem: "O formulário está indisponível neste site no momento. Tente de novo mais tarde." };
  }

  const controlador = new AbortController();
  // A API gratuita "dorme" sem uso e leva até um minuto para acordar.
  const espera = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);
  try {
    const resposta = await fetch(base + "publico/contato.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpoDoContato(dados)),
      signal: controlador.signal,
    });
    const json = await resposta.json().catch(() => null);
    return interpretarRespostaContato(resposta.status, json);
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === "AbortError") {
      return { sucesso: false, mensagem: "O servidor demorou demais para responder. Tente de novo em instantes." };
    }
    return { sucesso: false, mensagem: "Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo." };
  } finally {
    clearTimeout(espera);
  }
}
