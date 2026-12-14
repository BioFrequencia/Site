// Envio de avisos da escola (Escola > Envio de avisos e Notificações): a
// situação de cada canal do BioFrequência, por onde uma notificação saiu e
// quem a enviou. Funções puras, testadas em envio.test.ts.

import { formatarDataHora, formatarTelefone } from "./format.ts";
import type { CanaisDeEnvio, Notificacao, TipoCanalEnvio } from "./types";

export const NOME_DO_CANAL: Record<TipoCanalEnvio, string> = { email: "E-mail", whatsapp: "WhatsApp" };

export interface SituacaoDoCanal {
  classe: string;
  texto: string;
  detalhe: string;
}

/**
 * A situação de um canal do BioFrequência para a escola. O topo da tela e
 * os cards usam esta mesma função: um nunca contradiz o outro.
 */
export function situacaoDoEnvio(tipo: TipoCanalEnvio, disponivel: boolean, envioAutomatico: boolean): SituacaoDoCanal {
  const nome = tipo === "email" ? "pelo e-mail" : "pelo WhatsApp";
  if (!disponivel) {
    return {
      classe: "badge badge--pendente",
      texto: "Ainda não disponível",
      detalhe: `O envio ${nome} do BioFrequência ainda não está disponível. Os avisos por ${NOME_DO_CANAL[tipo]} ficam pendentes em Notificações até o canal ser ligado.`,
    };
  }
  if (envioAutomatico) {
    return {
      classe: "badge badge--enviada",
      texto: "Automático",
      detalhe: `Os avisos saem sozinhos ${nome} do BioFrequência: a cada registro, quando o aluno passa do limite e no resumo às famílias.`,
    };
  }
  return {
    classe: "badge badge--neutral",
    texto: "Manual",
    detalhe: `Os avisos ficam em Notificações. Quando alguém da escola clica em Enviar, eles saem ${nome} do BioFrequência e fica registrado quem enviou.`,
  };
}

/** A situação de cada canal, na ordem da tela (e-mail, WhatsApp). */
export function situacoesDoEnvio(dados: Pick<CanaisDeEnvio, "canais" | "envio_automatico">) {
  return (["email", "whatsapp"] as const).map((tipo) => ({
    tipo,
    situacao: situacaoDoEnvio(tipo, dados.canais[tipo], dados.envio_automatico),
  }));
}

/**
 * Por onde uma notificação saiu (remetente_envio): "sistema" (o WhatsApp do
 * BioFrequência), o e-mail dos avisos ou, em avisos antigos, o número da
 * escola (55 + DDD + número).
 */
export function remetenteLegivel(remetente: string): string {
  if (remetente === "sistema") return "WhatsApp do BioFrequência";
  if (remetente.includes("@")) return remetente;
  const digitos = remetente.replace(/\D/g, "");
  return formatarTelefone(digitos.length > 11 && digitos.startsWith("55") ? digitos.slice(2) : digitos);
}

/**
 * Quem enviou e quando: "Enviado por Ana em 14/12/2026 10:30". Vale para o
 * "Enviar" de um aviso (envio_manual_*) e para a mensagem que a equipe
 * escreveu (enviado_por). null quando ninguém da escola enviou (aviso
 * automático ou ainda pendente).
 */
export function registroDoEnvio(
  n: Pick<Notificacao, "status_notificacao" | "envio_manual_por" | "envio_manual_em" | "enviado_por" | "criado_em">
): string | null {
  const verbo = n.status_notificacao === "erro" ? "Envio tentado por" : "Enviado por";
  if (n.envio_manual_por && n.envio_manual_em) {
    return `${verbo} ${n.envio_manual_por} em ${formatarDataHora(n.envio_manual_em)}`;
  }
  if (n.enviado_por && n.criado_em && n.status_notificacao !== "pendente") {
    return `${verbo} ${n.enviado_por} em ${formatarDataHora(n.criado_em)}`;
  }
  return null;
}
