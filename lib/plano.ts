// Planos da escola (Escola > Plano) e o bloqueio da escola sem plano pago.
// Quem decide é a API (conta/perfil.php e assinatura/situacao.php): aqui
// ficam só as escolhas da tela - para onde levar quem entrou, que aviso
// mostrar e os textos. Funções puras, testadas em plano.test.ts.

import { formatarData, hojeNaEscola } from "./format.ts";
import type {
  AjusteDeAssinatura,
  AssinaturaNecessaria,
  CicloAssinatura,
  LimiteDeContas,
  OpcaoDePlano,
  MotivoAcesso,
  PedidoDeAssinatura,
  PlanoDaConta,
  PlanoEscola,
  SituacaoAssinatura,
  SituacaoDoPlano,
} from "./types";

/** A tela do plano (aba Plano de Escola). */
export const TELA_DO_PLANO = "/escola?aba=plano";

/** O texto da tela de bloqueio para quem não é da gestão. */
export const TEXTO_BLOQUEIO_EQUIPE = "A assinatura da escola está pendente. Peça à gestão para regularizar.";

export const NOMES_DOS_CICLOS: Record<CicloAssinatura, string> = { mensal: "Mensal", anual: "Anual" };
export const SUFIXOS_DOS_CICLOS: Record<CicloAssinatura, string> = { mensal: "/mês", anual: "/ano" };
/** O nome da cobrança de cada ciclo ("a mensalidade", "a anuidade"). */
export const COBRANCAS_DOS_CICLOS: Record<CicloAssinatura, string> = { mensal: "mensalidade", anual: "anuidade" };

// Preços e textos só vêm da API (helpers/plano.php): a tela não guarda nenhum.

function opcaoDe(planos: OpcaoDePlano[], plano: PlanoEscola): OpcaoDePlano | undefined {
  return planos.find((p) => p.plano === plano);
}

/** O preço do plano no ciclo, pela lista da API; null se ela não mandou. */
export function precoDoPlano(planos: OpcaoDePlano[], plano: PlanoEscola, ciclo: CicloAssinatura): number | null {
  const opcao = opcaoDe(planos, plano);
  return (ciclo === "anual" ? opcao?.preco_anual : (opcao?.preco_mensal ?? opcao?.preco)) ?? null;
}

/** O anual sem desconto (12 mensalidades), o preço que aparece riscado; null sem os preços. */
export function precoCheioDoAnual(planos: OpcaoDePlano[], plano: PlanoEscola): number | null {
  const opcao = opcaoDe(planos, plano);
  if (typeof opcao?.preco_anual_cheio === "number") return opcao.preco_anual_cheio;
  const mensal = precoDoPlano(planos, plano, "mensal");
  return mensal === null ? null : mensal * 12;
}

/** Quanto o anual economiza em relação a 12 mensalidades (0 se não economiza ou sem os preços). */
export function economiaDoAnual(planos: OpcaoDePlano[], plano: PlanoEscola): number {
  const opcao = opcaoDe(planos, plano);
  if (typeof opcao?.economia_anual === "number") return opcao.economia_anual;
  const cheio = precoCheioDoAnual(planos, plano);
  const anual = precoDoPlano(planos, plano, "anual");
  return cheio === null || anual === null ? 0 : Math.max(0, cheio - anual);
}

/** O anual dividido por 12 ("equivale a R$ 250/mês"); null sem o preço. */
export function anualPorMes(planos: OpcaoDePlano[], plano: PlanoEscola): number | null {
  const opcao = opcaoDe(planos, plano);
  if (typeof opcao?.preco_anual_por_mes === "number") return opcao.preco_anual_por_mes;
  const anual = precoDoPlano(planos, plano, "anual");
  return anual === null ? null : Math.round((anual / 12) * 100) / 100;
}

/** Os textos do plano, pela lista da API. */
export function textosDoPlano(planos: OpcaoDePlano[], plano: PlanoEscola): string[] {
  return opcaoDe(planos, plano)?.textos ?? [];
}

/** 3000 -> "R$ 3.000"; 250.5 -> "R$ 250,50": sem centavos quando é redondo. */
export function formatarPrecoCurto(valor: number): string {
  const texto = formatarPreco(valor);
  return texto.endsWith(",00") ? texto.slice(0, -3) : texto;
}

/**
 * O que o cartão do plano oferece à gestão, no ciclo escolhido no modal:
 * assinar (sem assinatura viva, inclusive na cortesia), trocar de plano,
 * trocar de ciclo (a API troca um de cada vez), desfazer uma troca pedida,
 * ou nada (é o plano e o ciclo atuais, ou quem vê não é da gestão).
 */
export type AcaoDoPlano = "assinar" | "trocar_plano" | "trocar_ciclo" | "desfazer_troca" | "atual" | "um_de_cada_vez" | null;

export function acaoDoPlano(
  s: Pick<SituacaoDoPlano, "cobranca_ativa" | "pode_gerenciar" | "situacao" | "plano" | "plano_pendente" | "ciclo">,
  plano: PlanoEscola,
  ciclo: CicloAssinatura,
  viva: boolean = temAssinaturaViva(s.situacao)
): AcaoDoPlano {
  if (!s.pode_gerenciar || !s.cobranca_ativa) return null;
  if (!viva) return "assinar";
  const cicloAtual = s.ciclo ?? "mensal";
  const destino = s.plano_pendente ?? s.plano;
  if (ciclo !== cicloAtual) return plano === destino ? "trocar_ciclo" : "um_de_cada_vez";
  if (s.plano_pendente !== null && plano === s.plano) return "desfazer_troca";
  return plano === destino ? "atual" : "trocar_plano";
}

/** "Em uso hoje": com a escola bloqueada, nenhum plano está em uso. */
export function textoEmUsoHoje(s: Pick<SituacaoDoPlano, "acesso" | "plano_efetivo" | "recursos">): string {
  if (s.acesso === "bloqueado") return "Nenhum plano ativo";
  return `${NOMES_DOS_PLANOS[s.plano_efetivo]} · ${
    s.recursos.envio_automatico ? "avisos às famílias saem sozinhos" : "avisos às famílias pela escola, com um clique"
  }`;
}

export const NOMES_DOS_PLANOS: Record<PlanoEscola, string> = { basico: "Básico", pro: "Pro" };

export const ROTULOS_SITUACAO_ASSINATURA: Record<SituacaoAssinatura, string> = {
  sem_assinatura: "Sem assinatura",
  aguardando_pagamento: "Aguardando o primeiro pagamento",
  ativa: "Em dia",
  em_atraso: "Mensalidade em atraso",
  cancelada: "Cancelada",
  cortesia: "Cortesia",
};

export const ROTULOS_MOTIVO_ACESSO: Record<MotivoAcesso, string> = {
  em_dia: "Em dia",
  cortesia: "Cortesia",
  aguardando_pagamento: "Aguardando pagamento",
  carencia: "Em carência",
  cancelada_ate_fim_do_periodo: "Cancelada (até o fim do período pago)",
  periodo_de_teste: "Período de teste",
  cobranca_desligada: "Cobrança desligada",
  sem_assinatura: "Sem plano",
  teste_encerrado: "Teste encerrado",
  pagamento_em_atraso: "Pagamento em atraso",
  assinatura_cancelada: "Assinatura cancelada",
};

/** 300 -> "R$ 300,00"; 1500.5 -> "R$ 1.500,50". */
export function formatarPreco(valor: number): string {
  const [inteiro, centavos] = Math.abs(valor).toFixed(2).split(".");
  const comPontos = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${valor < 0 ? "-" : ""}R$ ${comPontos},${centavos}`;
}

/** A escola está bloqueada (só com a cobrança ligada a API bloqueia). */
export function escolaBloqueada(plano: Pick<PlanoDaConta, "acesso"> | null | undefined): boolean {
  return plano?.acesso === "bloqueado";
}

/** Telas que continuam abertas para a escola bloqueada (os endpoints delas seguem liberados na API). */
const TELAS_ABERTAS = ["/conta", "/suporte", "/como-funciona"];

function dentroDe(caminho: string, telas: string[]): boolean {
  return telas.some((tela) => caminho === tela || caminho.startsWith(tela + "/"));
}

export type DestinoDoAcesso = "livre" | "bloqueado";

/**
 * O que fazer com quem abre uma tela do painel: seguir ("livre") ou ver o
 * modal dos planos que não fecha ("bloqueado": a gestão assina ou paga
 * por ele; o resto da equipe só vê). Minha conta, Suporte e Como funciona
 * seguem abertos. A equipe do sistema nunca é bloqueada; sem o plano (API
 * antiga ou falha ao ler), segue - a API bloqueia do mesmo jeito.
 */
export function destinoDoAcesso(
  plano: Pick<PlanoDaConta, "acesso"> | null | undefined,
  conta: { administrador?: boolean } | null | undefined,
  caminho: string
): DestinoDoAcesso {
  if (conta?.administrador || !escolaBloqueada(plano)) return "livre";
  return dentroDe(caminho, TELAS_ABERTAS) ? "livre" : "bloqueado";
}

/** A resposta é o 403 da escola bloqueada? */
export function ehAssinaturaNecessaria(resposta: { status?: number; dados?: unknown } | null | undefined): boolean {
  const dados = resposta?.dados as { codigo?: unknown } | null | undefined;
  return resposta?.status === 403 && dados?.codigo === "assinatura_necessaria";
}

/** A resposta é o 403 de um recurso só do Pro (ex.: o software desktop)? */
export function ehRecursoDoPro(resposta: { status?: number; dados?: unknown } | null | undefined): boolean {
  const dados = resposta?.dados as { codigo?: unknown } | null | undefined;
  return resposta?.status === 403 && dados?.codigo === "recurso_do_plano_pro";
}

/** Os dados do 409 "limite_de_contas" (equipe no limite do plano), ou null. */
export function limiteDeContas(resposta: { status?: number; dados?: unknown } | null | undefined): LimiteDeContas | null {
  const dados = resposta?.dados as Partial<LimiteDeContas> | null | undefined;
  if (dados?.codigo !== "limite_de_contas" || typeof dados.limite !== "number" || typeof dados.em_uso !== "number") return null;
  return dados as LimiteDeContas;
}

/** "3 de 5 contas em uso" na Equipe; null: sem limite (cobrança desligada ou API antiga). */
export function textoDoUsoDaEquipe(emUso: number, limite: number | null | undefined): string | null {
  if (typeof limite !== "number") return null;
  return `${emUso} de ${limite} contas ativas em uso no plano`;
}

/**
 * O plano depois de um 403 "assinatura_necessaria": bloqueado já, sem
 * esperar o perfil ser lido de novo (que confirma o resto).
 */
export function planoBloqueado(atual: PlanoDaConta | null, dados: AssinaturaNecessaria, mensagem: string): PlanoDaConta {
  const base: PlanoDaConta = atual ?? {
    cobranca_ativa: true,
    plano_efetivo: "basico",
    situacao: "sem_assinatura",
    envio_automatico: false,
    acesso: "bloqueado",
    motivo_acesso: dados.motivo_acesso,
    mensagem_acesso: null,
    acesso_ate: null,
    em_teste: false,
    teste_ate: null,
    dias_restantes_teste: null,
    em_carencia: false,
    carencia_ate: null,
    link_pagamento: null,
    pode_gerenciar: dados.pode_gerenciar,
  };
  return {
    ...base,
    acesso: "bloqueado",
    motivo_acesso: dados.motivo_acesso,
    mensagem_acesso: mensagem || base.mensagem_acesso,
    acesso_ate: null,
    envio_automatico: false,
    pode_gerenciar: dados.pode_gerenciar,
  };
}

/** O resumo do perfil a partir da situação completa (depois de assinar, trocar ou cancelar). */
export function planoDaSituacao(situacao: SituacaoDoPlano): PlanoDaConta {
  return {
    cobranca_ativa: situacao.cobranca_ativa,
    plano_efetivo: situacao.plano_efetivo,
    situacao: situacao.situacao,
    envio_automatico: situacao.recursos.envio_automatico,
    acesso: situacao.acesso,
    motivo_acesso: situacao.motivo_acesso,
    mensagem_acesso: situacao.mensagem_acesso,
    acesso_ate: situacao.acesso_ate,
    em_teste: situacao.em_teste,
    teste_ate: situacao.teste_ate,
    dias_restantes_teste: situacao.dias_restantes_teste,
    em_carencia: situacao.em_carencia,
    carencia_ate: situacao.carencia_ate,
    link_pagamento: situacao.link_pagamento,
    pode_gerenciar: situacao.pode_gerenciar,
    ciclo: situacao.ciclo ?? null,
    software_desktop: situacao.recursos.software_desktop ?? situacao.plano_efetivo === "pro",
    assistente_ia: situacao.recursos.assistente_ia ?? situacao.plano_efetivo === "pro",
    limite_contas: situacao.limite_contas ?? null,
  };
}

/** Dias de hoje até a data, contando os dois ("2026-12-07" a "2026-12-09" = 3); 0 se já passou. */
export function diasAte(data: string, hoje: string = hojeNaEscola()): number {
  const fim = Date.parse(`${data.slice(0, 10)}T00:00:00Z`);
  const inicio = Date.parse(`${hoje.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fim) || Number.isNaN(inicio)) return 0;
  return Math.max(0, Math.round((fim - inicio) / 86_400_000) + 1);
}

function faltam(dias: number): string {
  return dias <= 1 ? "hoje é o último dia" : `faltam ${dias} dias`;
}

export interface AvisoDoPlano {
  nivel: "info" | "atencao" | "perigo";
  texto: string;
  /** Mostrar o botão que abre a página de pagamento (só a gestão, com o link). */
  pagar: boolean;
  /** Mostrar o link para a tela do plano (só a gestão). */
  verPlano: boolean;
}

/**
 * O aviso do topo do painel com a escola liberada: período de teste,
 * primeira mensalidade em aberto, mensalidade em atraso (na carência) e
 * assinatura cancelada (até o fim do período pago). null: nada a dizer.
 */
export function avisoDoPlano(plano: PlanoDaConta | null | undefined, hoje: string = hojeNaEscola()): AvisoDoPlano | null {
  if (!plano || !plano.cobranca_ativa || plano.acesso !== "liberado") return null;
  const gestao = plano.pode_gerenciar;
  const comAcoes = (nivel: AvisoDoPlano["nivel"], texto: string, pagar = false): AvisoDoPlano => ({
    nivel,
    texto,
    pagar: gestao && pagar && !!plano.link_pagamento,
    verPlano: gestao,
  });
  const ate = plano.acesso_ate;
  switch (plano.motivo_acesso) {
    case "periodo_de_teste": {
      const dias = plano.dias_restantes_teste ?? (plano.teste_ate ? diasAte(plano.teste_ate, hoje) : 0);
      return comAcoes(
        dias <= 3 ? "atencao" : "info",
        `Período de teste: ${faltam(dias)}.` + (gestao ? " Escolha um plano para continuar usando depois." : "")
      );
    }
    case "aguardando_pagamento": {
      if (!gestao) return null;
      const prazo = ate ? ` até ${formatarData(ate)} (${faltam(diasAte(ate, hoje))})` : "";
      return comAcoes("atencao", `Falta pagar a primeira mensalidade. Pague${prazo} para não perder o acesso.`, true);
    }
    case "carencia": {
      const limite = plano.carencia_ate ?? ate;
      const prazo = limite ? ` O acesso continua até ${formatarData(limite)} (${faltam(diasAte(limite, hoje))}).` : "";
      return comAcoes(
        "perigo",
        `A mensalidade está em atraso.${prazo}` + (gestao ? " Pague para não perder o acesso." : " Avise a gestão da escola."),
        true
      );
    }
    case "cancelada_ate_fim_do_periodo":
      return comAcoes(
        "info",
        `A assinatura foi cancelada: o acesso continua${ate ? ` até ${formatarData(ate)}` : " até o fim do período pago"}.` +
          (gestao ? " Para continuar depois, assine de novo." : "")
      );
  }
  return null;
}

/** Situações com assinatura viva no Asaas: dá para pagar, trocar de plano e cancelar. */
export function temAssinaturaViva(situacao: SituacaoAssinatura): boolean {
  return situacao === "aguardando_pagamento" || situacao === "ativa" || situacao === "em_atraso";
}

/** A frase do plano atual na tela do plano. */
export function descricaoDaSituacao(
  s: Pick<SituacaoDoPlano, "cobranca_ativa" | "situacao" | "plano" | "plano_efetivo" | "plano_pendente" | "pago_ate" | "vencimento" | "ciclo">
): string {
  if (!s.cobranca_ativa) {
    return "A cobrança ainda não foi ligada: a escola usa tudo, inclusive o envio automático, e não há nada a pagar por enquanto.";
  }
  const anual = s.ciclo === "anual";
  const cobranca = anual ? "anuidade" : "mensalidade";
  const nome = NOMES_DOS_PLANOS[s.plano ?? s.plano_efetivo] + (anual ? " anual" : "");
  const destino = s.plano_pendente ? NOMES_DOS_PLANOS[s.plano_pendente] : "";
  const pendente = !s.plano_pendente
    ? ""
    : anual
      ? ` A troca para o ${destino} vale na renovação${s.pago_ate ? ` (depois de ${formatarData(s.pago_ate)})` : ""}, quando a anuidade com o valor novo for paga.`
      : s.plano_pendente === "pro"
        ? " A troca para o Pro vale quando a mensalidade com o valor novo for paga."
        : ` A troca para o Básico vale${s.pago_ate ? ` depois de ${formatarData(s.pago_ate)}` : " no fim do período pago"}.`;
  switch (s.situacao) {
    case "cortesia":
      return "A escola tem o plano Pro como cortesia: não há nada a pagar.";
    case "aguardando_pagamento":
      return `Plano ${nome}, esperando o pagamento da primeira ${cobranca}${s.vencimento ? ` (vence em ${formatarData(s.vencimento)})` : ""}.${pendente}`;
    case "ativa":
      return `Plano ${nome}, em dia${s.pago_ate ? `: pago até ${formatarData(s.pago_ate)}` : ""}.${pendente}`;
    case "em_atraso":
      return `Plano ${nome}, com a ${cobranca} em atraso.${pendente}`;
    case "cancelada":
      return `A assinatura do plano ${nome} foi cancelada${s.pago_ate ? `; o período pago vai até ${formatarData(s.pago_ate)}` : ""}.`;
  }
  return "A escola ainda não escolheu um plano.";
}

/** Só os dígitos do CPF ou CNPJ. */
export function digitosDoDocumento(valor: string): string {
  return valor.replace(/\D/g, "");
}

/**
 * Confere o pedido de assinatura antes de mandar (a API confere de novo,
 * inclusive os dígitos verificadores). null: tudo certo.
 */
export function erroDoPedido(pedido: PedidoDeAssinatura): { campo: keyof PedidoDeAssinatura; texto: string } | null {
  const nome = pedido.nome.trim();
  if (nome.length < 3 || nome.length > 100) {
    return { campo: "nome", texto: "Informe o nome de quem paga (ex.: APM da E.E. ...), com até 100 caracteres." };
  }
  const documento = digitosDoDocumento(pedido.cpf_cnpj);
  if (documento.length !== 11 && documento.length !== 14) {
    return { campo: "cpf_cnpj", texto: "Informe o CNPJ da APM (14 dígitos) ou um CPF (11 dígitos)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pedido.email.trim())) {
    return { campo: "email", texto: "Informe um e-mail válido para receber as cobranças." };
  }
  return null;
}

export interface FormularioDeAjuste {
  situacao: SituacaoAssinatura;
  plano: PlanoEscola | "";
  pago_ate: string;
  observacao: string;
}

/**
 * Administração › Assinaturas: o ajuste à mão como a API pede
 * (admin/atualizarAssinatura.php). Cortesia é sempre Pro; "ativa" (paga
 * fora do Asaas) exige o plano e até quando está pago.
 */
export function ajusteDoFormulario(idEscola: number, f: FormularioDeAjuste): { ajuste: AjusteDeAssinatura } | { erro: string } {
  const observacao = f.observacao.trim();
  if (observacao.length > 300) return { erro: "A observação tem no máximo 300 caracteres." };
  if (f.pago_ate && !/^\d{4}-\d{2}-\d{2}$/.test(f.pago_ate)) return { erro: "Informe a data em que o período pago termina." };
  if (f.situacao === "ativa" && (!f.plano || !f.pago_ate)) {
    return { erro: "Para marcar como paga, escolha o plano e até quando está pago." };
  }
  const ajuste: AjusteDeAssinatura = { id_escola: idEscola, situacao: f.situacao };
  if (f.situacao !== "cortesia" && f.plano) ajuste.plano = f.plano;
  if (f.pago_ate) ajuste.pago_ate = f.pago_ate;
  if (observacao) ajuste.observacao = observacao;
  return { ajuste };
}
