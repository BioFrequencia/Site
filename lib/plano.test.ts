import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acaoDoPlano,
  ajusteDoFormulario,
  anualPorMes,
  avisoDoPlano,
  descricaoDaSituacao,
  destinoDoAcesso,
  diasAte,
  economiaDoAnual,
  ehAssinaturaNecessaria,
  ehRecursoDoPro,
  erroDoPedido,
  escolaBloqueada,
  formatarPreco,
  formatarPrecoCurto,
  limiteDeContas,
  planoBloqueado,
  planoDaSituacao,
  precoCheioDoAnual,
  precoDoPlano,
  temAssinaturaViva,
  textoDoUsoDaEquipe,
  textoEmUsoHoje,
  textosDoPlano,
} from "./plano.ts";
import type { OpcaoDePlano, PlanoDaConta, SituacaoDoPlano } from "./types.ts";

const HOJE = "2026-12-07";

function plano(mudancas: Partial<PlanoDaConta> = {}): PlanoDaConta {
  return {
    cobranca_ativa: true,
    plano_efetivo: "basico",
    situacao: "ativa",
    envio_automatico: false,
    acesso: "liberado",
    motivo_acesso: "em_dia",
    mensagem_acesso: null,
    acesso_ate: null,
    em_teste: false,
    teste_ate: null,
    dias_restantes_teste: null,
    em_carencia: false,
    carencia_ate: null,
    link_pagamento: null,
    pode_gerenciar: true,
    ...mudancas,
  };
}

test("os preços aparecem em reais, com vírgula e ponto de milhar", () => {
  assert.equal(formatarPreco(300), "R$ 300,00");
  assert.equal(formatarPreco(500), "R$ 500,00");
  assert.equal(formatarPreco(1500.5), "R$ 1.500,50");
  assert.equal(formatarPreco(0), "R$ 0,00");
});

test("escola liberada, sem plano lido ou equipe do sistema: segue para a tela pedida", () => {
  assert.equal(destinoDoAcesso(plano(), {}, "/dashboard"), "livre");
  assert.equal(destinoDoAcesso(null, {}, "/dashboard"), "livre");
  assert.equal(destinoDoAcesso(undefined, undefined, "/registros"), "livre");
  assert.equal(destinoDoAcesso(plano({ acesso: "bloqueado" }), { administrador: true }, "/admin"), "livre");
});

test("escola bloqueada: gestão e equipe veem o modal dos planos, fora de Conta, Suporte e Como funciona", () => {
  const gestao = plano({ acesso: "bloqueado", motivo_acesso: "sem_assinatura", pode_gerenciar: true });
  assert.equal(destinoDoAcesso(gestao, {}, "/dashboard"), "bloqueado");
  assert.equal(destinoDoAcesso(gestao, {}, "/turmas/12"), "bloqueado");
  assert.equal(destinoDoAcesso(gestao, {}, "/escola"), "bloqueado");
  assert.equal(destinoDoAcesso(gestao, {}, "/conta"), "livre");
  assert.equal(destinoDoAcesso(gestao, {}, "/suporte"), "livre");
  assert.equal(destinoDoAcesso(gestao, {}, "/escolas"), "bloqueado");

  const coordenacao = plano({ acesso: "bloqueado", motivo_acesso: "pagamento_em_atraso", pode_gerenciar: false });
  assert.equal(destinoDoAcesso(coordenacao, {}, "/dashboard"), "bloqueado");
  assert.equal(destinoDoAcesso(coordenacao, {}, "/escola"), "bloqueado");
  assert.equal(destinoDoAcesso(coordenacao, {}, "/conta"), "livre");
  assert.equal(destinoDoAcesso(coordenacao, {}, "/suporte"), "livre");
});

test("só o 403 com o código da assinatura vira o bloqueio", () => {
  const dados = { codigo: "assinatura_necessaria", acesso: "bloqueado", motivo_acesso: "sem_assinatura", pode_gerenciar: true };
  assert.equal(ehAssinaturaNecessaria({ status: 403, dados }), true);
  assert.equal(ehAssinaturaNecessaria({ status: 403, dados: { codigo: "somente_gestao" } }), false);
  assert.equal(ehAssinaturaNecessaria({ status: 409, dados }), false);
  assert.equal(ehAssinaturaNecessaria({ status: 403, dados: null }), false);
  assert.equal(ehAssinaturaNecessaria(null), false);
  assert.equal(ehRecursoDoPro({ status: 403, dados: { codigo: "recurso_do_plano_pro" } }), true);
  assert.equal(ehRecursoDoPro({ status: 403, dados }), false);
});

test("o 403 bloqueia na hora, guardando o que já se sabia do plano", () => {
  const dados = { codigo: "assinatura_necessaria" as const, acesso: "bloqueado" as const, motivo_acesso: "teste_encerrado" as const, pode_gerenciar: false };
  const semPlano = planoBloqueado(null, dados, "O acesso está bloqueado.");
  assert.equal(escolaBloqueada(semPlano), true);
  assert.equal(semPlano.motivo_acesso, "teste_encerrado");
  assert.equal(semPlano.pode_gerenciar, false);
  assert.equal(semPlano.mensagem_acesso, "O acesso está bloqueado.");

  const comPlano = planoBloqueado(plano({ link_pagamento: "https://pagar", envio_automatico: true }), dados, "");
  assert.equal(comPlano.acesso, "bloqueado");
  assert.equal(comPlano.link_pagamento, "https://pagar");
  assert.equal(comPlano.envio_automatico, false);
});

test("a situação completa vira o resumo do perfil", () => {
  const situacao: SituacaoDoPlano = {
    ...plano({ plano_efetivo: "pro" }),
    plano: "pro",
    plano_pendente: null,
    ciclo: "anual",
    limite_contas: 15,
    recursos: { envio_automatico: true, software_desktop: true, assistente_ia: true },
    motivo_envio_manual: null,
    vencimento: null,
    pago_ate: "2027-01-07",
    em_atraso_desde: null,
    carencia_dias: 7,
    planos: [],
  };
  const resumo = planoDaSituacao(situacao);
  assert.equal(resumo.envio_automatico, true);
  assert.equal(resumo.plano_efetivo, "pro");
  assert.equal(resumo.ciclo, "anual");
  assert.equal(resumo.software_desktop, true);
  assert.equal(resumo.assistente_ia, true);
  assert.equal(resumo.limite_contas, 15);
  assert.equal("planos" in resumo, false);
});

test("dias até uma data contam hoje e o último dia", () => {
  assert.equal(diasAte("2026-12-07", HOJE), 1);
  assert.equal(diasAte("2026-12-09", HOJE), 3);
  assert.equal(diasAte("2026-12-01", HOJE), 0);
  assert.equal(diasAte("2027-01-06", HOJE), 31);
});

test("sem cobrança ligada, em dia ou bloqueada: nenhum aviso no topo", () => {
  assert.equal(avisoDoPlano(plano({ cobranca_ativa: false, motivo_acesso: "cobranca_desligada" }), HOJE), null);
  assert.equal(avisoDoPlano(plano(), HOJE), null);
  assert.equal(avisoDoPlano(plano({ motivo_acesso: "cortesia" }), HOJE), null);
  assert.equal(avisoDoPlano(plano({ acesso: "bloqueado", motivo_acesso: "sem_assinatura" }), HOJE), null);
  assert.equal(avisoDoPlano(null, HOJE), null);
});

test("período de teste: os dias que faltam, para toda a equipe", () => {
  const gestao = avisoDoPlano(plano({ motivo_acesso: "periodo_de_teste", em_teste: true, dias_restantes_teste: 10, teste_ate: "2026-12-16" }), HOJE);
  assert.equal(gestao?.nivel, "info");
  assert.match(gestao!.texto, /faltam 10 dias/);
  assert.match(gestao!.texto, /Escolha um plano/);
  assert.equal(gestao?.verPlano, true);

  const coordenacao = avisoDoPlano(
    plano({ motivo_acesso: "periodo_de_teste", em_teste: true, dias_restantes_teste: 1, pode_gerenciar: false }),
    HOJE
  );
  assert.equal(coordenacao?.nivel, "atencao");
  assert.match(coordenacao!.texto, /hoje é o último dia/);
  assert.doesNotMatch(coordenacao!.texto, /Escolha um plano/);
  assert.equal(coordenacao?.verPlano, false);
});

test("primeira mensalidade em aberto: só a gestão vê, com o prazo e o botão de pagar", () => {
  const aguardando = { motivo_acesso: "aguardando_pagamento" as const, situacao: "aguardando_pagamento" as const, acesso_ate: "2026-12-17" };
  const gestao = avisoDoPlano(plano({ ...aguardando, link_pagamento: "https://www.asaas.com/i/123" }), HOJE);
  assert.equal(gestao?.nivel, "atencao");
  assert.match(gestao!.texto, /17\/12\/2026/);
  assert.match(gestao!.texto, /faltam 11 dias/);
  assert.equal(gestao?.pagar, true);

  assert.equal(avisoDoPlano(plano({ ...aguardando, link_pagamento: null }), HOJE)?.pagar, false);
  assert.equal(avisoDoPlano(plano({ ...aguardando, pode_gerenciar: false }), HOJE), null);
});

test("mensalidade em atraso na carência: os dias que faltam; quem não é gestão avisa a gestão", () => {
  const atraso = { motivo_acesso: "carencia" as const, situacao: "em_atraso" as const, em_carencia: true, carencia_ate: "2026-12-10", acesso_ate: "2026-12-10" };
  const gestao = avisoDoPlano(plano({ ...atraso, link_pagamento: "https://pagar" }), HOJE);
  assert.equal(gestao?.nivel, "perigo");
  assert.match(gestao!.texto, /10\/12\/2026 \(faltam 4 dias\)/);
  assert.match(gestao!.texto, /Pague/);
  assert.equal(gestao?.pagar, true);

  const coordenacao = avisoDoPlano(plano({ ...atraso, pode_gerenciar: false, link_pagamento: "https://pagar" }), HOJE);
  assert.match(coordenacao!.texto, /Avise a gestão/);
  assert.equal(coordenacao?.pagar, false);
});

test("assinatura cancelada: o acesso vale até o fim do período pago", () => {
  const aviso = avisoDoPlano(plano({ motivo_acesso: "cancelada_ate_fim_do_periodo", situacao: "cancelada", acesso_ate: "2026-12-20" }), HOJE);
  assert.match(aviso!.texto, /até 20\/12\/2026/);
});

test("trocar e cancelar só com assinatura viva", () => {
  assert.equal(temAssinaturaViva("aguardando_pagamento"), true);
  assert.equal(temAssinaturaViva("ativa"), true);
  assert.equal(temAssinaturaViva("em_atraso"), true);
  assert.equal(temAssinaturaViva("sem_assinatura"), false);
  assert.equal(temAssinaturaViva("cancelada"), false);
  assert.equal(temAssinaturaViva("cortesia"), false);
});

test("a frase do plano atual diz a situação e a troca pendente", () => {
  const base = { cobranca_ativa: true, plano: "pro" as const, plano_efetivo: "pro" as const, plano_pendente: null, pago_ate: null, vencimento: null };
  assert.match(descricaoDaSituacao({ ...base, cobranca_ativa: false, situacao: "sem_assinatura" }), /nada a pagar/);
  assert.match(descricaoDaSituacao({ ...base, situacao: "cortesia" }), /cortesia/);
  assert.match(descricaoDaSituacao({ ...base, situacao: "ativa", pago_ate: "2027-01-07" }), /Plano Pro, em dia: pago até 07\/01\/2027/);
  assert.match(
    descricaoDaSituacao({ ...base, situacao: "ativa", pago_ate: "2027-01-07", plano_pendente: "basico" }),
    /troca para o Básico vale depois de 07\/01\/2027/
  );
  assert.match(descricaoDaSituacao({ ...base, plano: "basico", situacao: "aguardando_pagamento", vencimento: "2026-12-10" }), /Básico.*10\/12\/2026/);
  assert.match(descricaoDaSituacao({ ...base, plano: null, plano_efetivo: "basico", situacao: "sem_assinatura" }), /ainda não escolheu/);
  assert.match(
    descricaoDaSituacao({ ...base, ciclo: "anual", plano: "basico", situacao: "ativa", pago_ate: "2027-12-07", plano_pendente: "pro" }),
    /Plano Básico anual.*troca para o Pro vale na renovação \(depois de 07\/12\/2027\)/
  );
  assert.match(descricaoDaSituacao({ ...base, ciclo: "anual", situacao: "em_atraso" }), /anuidade em atraso/);
});

const PLANOS_DA_API: OpcaoDePlano[] = [
  { plano: "basico", nome: "Básico", preco: 300, preco_texto: "R$ 300,00/mês", preco_mensal: 300, preco_anual: 3000, limite_contas: 5,
    textos: ["Sistema completo pelo site e pelo tablet"], descricao: "", recursos: { envio_automatico: false, software_desktop: false } },
  { plano: "pro", nome: "Pro", preco: 450, preco_texto: "R$ 450,00/mês", preco_mensal: 450, preco_anual: 4500, limite_contas: 15,
    textos: ["Tudo do Básico", "Assistente com IA (em breve)"], descricao: "", recursos: { envio_automatico: true, software_desktop: true } },
];

test("preços por ciclo só vêm da API; o anual cheio e a economia são os calculados por ela", () => {
  assert.equal(precoDoPlano(PLANOS_DA_API, "pro", "mensal"), 450);
  assert.equal(precoDoPlano(PLANOS_DA_API, "pro", "anual"), 4500);
  assert.equal(precoDoPlano([], "basico", "mensal"), null);
  assert.equal(precoDoPlano([], "basico", "anual"), null);
  const comCalculo = PLANOS_DA_API.map((p) => ({ ...p, preco_anual_cheio: 3600, economia_anual: 600, preco_anual_por_mes: 250 }));
  assert.equal(precoCheioDoAnual(comCalculo, "basico"), 3600);
  assert.equal(economiaDoAnual(comCalculo, "basico"), 600);
  assert.equal(anualPorMes(comCalculo, "basico"), 250);
  // API sem os campos calculados: calcula pelos preços dela (mensal × 12).
  assert.equal(precoCheioDoAnual(PLANOS_DA_API, "pro"), 5400);
  assert.equal(economiaDoAnual(PLANOS_DA_API, "basico"), 600);
  assert.equal(economiaDoAnual(PLANOS_DA_API, "pro"), 900);
  assert.equal(anualPorMes(PLANOS_DA_API, "pro"), 375);
  assert.equal(precoCheioDoAnual([], "pro"), null);
  assert.equal(economiaDoAnual([], "pro"), 0);
  assert.equal(formatarPrecoCurto(3600), "R$ 3.600");
  assert.equal(formatarPrecoCurto(250.5), "R$ 250,50");
});

test("os textos dos planos vêm da API", () => {
  assert.deepEqual(textosDoPlano(PLANOS_DA_API, "pro"), ["Tudo do Básico", "Assistente com IA (em breve)"]);
  assert.deepEqual(textosDoPlano([], "pro"), []);
});

test("o cartão do plano: assinar, trocar plano ou ciclo (um de cada vez), desfazer, atual", () => {
  const base = { cobranca_ativa: true, pode_gerenciar: true, situacao: "ativa" as const, plano: "basico" as const, plano_pendente: null, ciclo: "mensal" as const };
  assert.equal(acaoDoPlano({ ...base, situacao: "sem_assinatura" }, "pro", "anual"), "assinar");
  assert.equal(acaoDoPlano({ ...base, situacao: "cortesia" }, "pro", "anual"), "assinar");
  assert.equal(acaoDoPlano(base, "basico", "mensal"), "atual");
  assert.equal(acaoDoPlano(base, "pro", "mensal"), "trocar_plano");
  assert.equal(acaoDoPlano(base, "basico", "anual"), "trocar_ciclo");
  assert.equal(acaoDoPlano(base, "pro", "anual"), "um_de_cada_vez");
  assert.equal(acaoDoPlano({ ...base, plano_pendente: "pro" }, "basico", "mensal"), "desfazer_troca");
  assert.equal(acaoDoPlano({ ...base, plano_pendente: "pro" }, "pro", "mensal"), "atual");
  assert.equal(acaoDoPlano({ ...base, plano_pendente: "pro" }, "pro", "anual"), "trocar_ciclo");
  assert.equal(acaoDoPlano({ ...base, pode_gerenciar: false }, "pro", "mensal"), null);
  assert.equal(acaoDoPlano({ ...base, cobranca_ativa: false }, "pro", "mensal"), null);
  assert.equal(acaoDoPlano(base, "pro", "mensal", false), "assinar");
});

test("em uso hoje: nenhum plano ativo com a escola bloqueada", () => {
  const recursos = { envio_automatico: false, software_desktop: false };
  assert.equal(textoEmUsoHoje({ acesso: "bloqueado", plano_efetivo: "basico", recursos }), "Nenhum plano ativo");
  assert.match(textoEmUsoHoje({ acesso: "liberado", plano_efetivo: "basico", recursos }), /^Básico · /);
});

test("o 409 do limite de contas é reconhecido e o uso aparece na equipe", () => {
  const dados = { codigo: "limite_de_contas", limite: 5, em_uso: 5, plano_efetivo: "basico" };
  assert.deepEqual(limiteDeContas({ status: 409, dados }), dados);
  assert.equal(limiteDeContas({ status: 409, dados: { codigo: "outro" } }), null);
  assert.equal(limiteDeContas(null), null);
  assert.equal(textoDoUsoDaEquipe(3, 5), "3 de 5 contas ativas em uso no plano");
  assert.equal(textoDoUsoDaEquipe(3, null), null);
  assert.equal(textoDoUsoDaEquipe(3, undefined), null);
});

test("o pedido de assinatura confere nome, CPF/CNPJ e e-mail antes de mandar", () => {
  const certo = { plano: "basico" as const, ciclo: "anual" as const, nome: "APM da E.E. Exemplo", cpf_cnpj: "12.345.678/0001-95", email: "apm@escola.sp.gov.br" };
  assert.equal(erroDoPedido(certo), null);
  assert.equal(erroDoPedido({ ...certo, cpf_cnpj: "123.456.789-09" }), null);
  assert.equal(erroDoPedido({ ...certo, nome: "AP" })?.campo, "nome");
  assert.equal(erroDoPedido({ ...certo, cpf_cnpj: "1234" })?.campo, "cpf_cnpj");
  assert.equal(erroDoPedido({ ...certo, email: "apm@" })?.campo, "email");
});

test("ajuste da equipe: cortesia sem plano; paga exige plano e data", () => {
  const vazio = { plano: "" as const, pago_ate: "", observacao: "" };
  assert.deepEqual(ajusteDoFormulario(7, { ...vazio, situacao: "cortesia", plano: "basico" }), { ajuste: { id_escola: 7, situacao: "cortesia" } });
  assert.ok("erro" in ajusteDoFormulario(7, { ...vazio, situacao: "ativa" }));
  assert.ok("erro" in ajusteDoFormulario(7, { ...vazio, situacao: "ativa", plano: "pro" }));
  assert.deepEqual(ajusteDoFormulario(7, { situacao: "ativa", plano: "pro", pago_ate: "2027-02-01", observacao: "  Empenho 123 " }), {
    ajuste: { id_escola: 7, situacao: "ativa", plano: "pro", pago_ate: "2027-02-01", observacao: "Empenho 123" },
  });
  assert.ok("erro" in ajusteDoFormulario(7, { ...vazio, situacao: "cancelada", observacao: "x".repeat(301) }));
});
