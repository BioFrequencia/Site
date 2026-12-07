// Envio automático da escola (Escola > Envio automático): o selo de cada
// canal, por onde uma notificação saiu e o resumo do diagnóstico da equipe.
// Funções puras, testadas em envio.test.ts.

import { formatarDataHora, formatarTelefone } from "./format.ts";
import type { CanalEnvio, ResumoCanaisDasEscolas, TipoCanalEnvio } from "./types";

export const NOME_DO_PROVEDOR: Record<CanalEnvio["provedor"], string> = {
  brevo: "Brevo",
  resend: "Resend",
  meta: "Meta (WhatsApp Cloud API)",
};

export interface SituacaoDoCanal {
  classe: string;
  texto: string;
  detalhe: string;
}

/**
 * O selo e a frase de um canal na tela. Sem canal próprio, diz por onde
 * os avisos saem hoje: pelo canal do sistema ou por ninguém (ficam em
 * Notificações para a escola mandar).
 */
export function situacaoDoCanal(tipo: TipoCanalEnvio, canal: CanalEnvio | null, sistema: boolean): SituacaoDoCanal {
  if (canal === null) {
    if (sistema) {
      return {
        classe: "badge badge--neutral",
        texto: "Usando o do sistema",
        detalhe:
          tipo === "email"
            ? "Sem e-mail próprio: os avisos saem pelo remetente do BioFrequência."
            : "Sem WhatsApp próprio: os avisos saem pelo número do BioFrequência.",
      };
    }
    return {
      classe: "badge badge--pendente",
      texto: "Sem envio automático",
      detalhe:
        tipo === "email"
          ? "Sem e-mail para os avisos: eles ficam em Notificações, para a escola mandar por outro meio."
          : "Sem WhatsApp automático: os avisos ficam em Notificações, com o link pronto para mandar pelo WhatsApp da escola.",
    };
  }
  // Quando a conferência ao salvar não é conclusiva, a API guarda o motivo
  // em ultimo_erro sem verificado_em: é "não conferido", não "com erro".
  if (!canal.verificado_em) {
    return {
      classe: "badge badge--atencao",
      texto: "Não conferido",
      detalhe: canal.ultimo_erro
        ? `Ainda não conferido: ${canal.ultimo_erro}`
        : "O provedor ainda não confirmou esta configuração: use Enviar teste para conferir.",
    };
  }
  if (canal.ultimo_erro) {
    return { classe: "badge badge--erro", texto: "Com erro", detalhe: `Último erro: ${canal.ultimo_erro}` };
  }
  return {
    classe: "badge badge--enviada",
    texto: "Conferido",
    detalhe: `Conferido em ${formatarDataHora(canal.verificado_em)}: os avisos saem por aqui.`,
  };
}

/**
 * O selo do canal conforme o plano: sem envio automático (Básico), o canal
 * da escola fica só guardado, para valer quando ela passar ao Pro - nada
 * sai sozinho, nem pelo sistema.
 */
export function situacaoDoCanalNoPlano(
  tipo: TipoCanalEnvio,
  canal: CanalEnvio | null,
  sistema: boolean,
  envioAutomatico: boolean
): SituacaoDoCanal {
  if (envioAutomatico) return situacaoDoCanal(tipo, canal, sistema);
  const nome = tipo === "email" ? "o e-mail" : "o WhatsApp";
  if (canal === null) {
    return {
      classe: "badge badge--neutral",
      texto: "Não configurado",
      detalhe: `Opcional: no Pro, os avisos podem sair por ${nome} da escola.`,
    };
  }
  return {
    classe: "badge badge--neutral",
    texto: "Guardado para o Pro",
    detalhe: `Configurado: passa a ser usado quando a escola estiver no plano Pro. Até lá, os avisos ficam em Notificações.`,
  };
}

/**
 * O final da chave salva como a tela mostra ("••••1234"). A API manda só
 * os últimos caracteres; se já vierem com os pontos, não repete.
 */
export function credencialMascarada(final: string | null | undefined): string | null {
  const caracteres = (final ?? "").replace(/^[•*\s]+/, "").trim();
  return caracteres ? `••••${caracteres}` : null;
}

/**
 * Por onde uma notificação saiu (remetente_envio): o e-mail, o número da
 * escola (55 + DDD + número) ou "sistema" (o WhatsApp do BioFrequência).
 */
export function remetenteLegivel(remetente: string): string {
  if (remetente === "sistema") return "WhatsApp do BioFrequência";
  if (remetente.includes("@")) return remetente;
  const digitos = remetente.replace(/\D/g, "");
  return formatarTelefone(digitos.length > 11 && digitos.startsWith("55") ? digitos.slice(2) : digitos);
}

/** Diagnóstico da equipe: quantas escolas têm o próprio canal, conferido ou com erro. */
export function resumoCanaisDasEscolas({ escolas, verificadas, com_erro }: ResumoCanaisDasEscolas): string {
  if (escolas === 0) return "Nenhuma escola com canal próprio: todas usam o do sistema.";
  const partes = [verificadas === 1 ? "1 conferido" : `${verificadas} conferidos`];
  if (com_erro > 0) partes.push(`${com_erro} com erro`);
  return `${escolas === 1 ? "1 escola" : `${escolas} escolas`} com canal próprio (${partes.join(", ")}).`;
}
