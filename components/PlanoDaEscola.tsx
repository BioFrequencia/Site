"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import {
  COBRANCAS_DOS_CICLOS,
  descricaoDaSituacao,
  digitosDoDocumento,
  economiaDoAnual,
  erroDoPedido,
  formatarPreco,
  NOMES_DOS_CICLOS,
  NOMES_DOS_PLANOS,
  planoDaSituacao,
  precoDoPlano,
  ROTULOS_SITUACAO_ASSINATURA,
  SUFIXOS_DOS_CICLOS,
  temAssinaturaViva,
  textosDoPlano,
} from "@/lib/plano";
import type { CicloAssinatura, PedidoDeAssinatura, PlanoEscola, SituacaoAssinatura, SituacaoDoPlano } from "@/lib/types";
import { Esqueleto } from "./Esqueleto";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

const PLANOS: PlanoEscola[] = ["basico", "pro"];
const CICLOS: CicloAssinatura[] = ["mensal", "anual"];

const CLASSE_SITUACAO: Record<SituacaoAssinatura, string> = {
  sem_assinatura: "badge badge--neutral",
  aguardando_pagamento: "badge badge--atencao",
  ativa: "badge badge--enviada",
  em_atraso: "badge badge--erro",
  cancelada: "badge badge--neutral",
  cortesia: "badge badge--enviada",
};

/**
 * Escola > Plano: o plano da escola, os dois planos lado a lado e, para a
 * gestão, assinar (quem paga: normalmente o CNPJ da APM), pagar pela
 * página do Asaas, trocar de plano e cancelar. O resto da equipe só vê.
 * Abre mesmo com a escola bloqueada: é daqui que ela volta a usar.
 */
export function AbaPlano() {
  const { atualizarPlano } = useAuth();
  const { mostrarToast } = useToast();
  const [situacao, setSituacao] = useState<SituacaoDoPlano | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [escolhido, setEscolhido] = useState<PlanoEscola | null>(null);
  const [cicloEscolhido, setCicloEscolhido] = useState<CicloAssinatura>("mensal");
  const [trocandoPara, setTrocandoPara] = useState<PlanoEscola | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // A API disse que não há assinatura para trocar (ex.: paga por fora): mostra o "assinar".
  const [semAssinaturaNoAsaas, setSemAssinaturaNoAsaas] = useState(false);

  const aplicar = useCallback(
    (nova: SituacaoDoPlano) => {
      setSituacao(nova);
      atualizarPlano(planoDaSituacao(nova));
    },
    [atualizarPlano]
  );

  const carregar = useCallback(
    async (segundoPlano = false) => {
      const resposta = await Api.situacaoDoPlano(segundoPlano ? { segundoPlano: true } : undefined);
      if (resposta.sucesso && resposta.dados) {
        aplicar(resposta.dados);
        setErro(null);
      } else if (!segundoPlano) {
        setErro(resposta.mensagem);
      }
    },
    [aplicar]
  );

  useEffect(() => {
    carregar();
    // Depois de pagar na página do Asaas (outra aba), a situação volta atualizada.
    function aoVoltar() {
      if (document.visibilityState === "visible") void carregar(true);
    }
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  async function atualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (erro) return <div className="error-block">{erro}</div>;
  if (!situacao) return <Esqueleto variante="cartoes" texto="Carregando o plano da escola…" />;

  const gestao = situacao.pode_gerenciar;
  const cobranca = situacao.cobranca_ativa;
  const viva = temAssinaturaViva(situacao.situacao) && !semAssinaturaNoAsaas;
  const cortesia = situacao.situacao === "cortesia";
  const podeAssinar = gestao && cobranca && !viva && !cortesia;
  const planoAtual: PlanoEscola | null = cortesia ? "pro" : viva ? situacao.plano : null;
  // Com assinatura, os preços são os do ciclo dela; sem, os do ciclo escolhido aqui.
  const ciclo: CicloAssinatura = viva ? (situacao.ciclo ?? "mensal") : cicloEscolhido;
  const precoDe = (plano: PlanoEscola) => precoDoPlano(situacao.planos, plano, ciclo);
  const aPagar = gestao && cobranca && viva && (situacao.situacao !== "ativa" || situacao.acesso === "bloqueado");

  async function trocar(plano: PlanoEscola) {
    setOcupado(true);
    const resposta = await Api.trocarPlano(plano);
    setOcupado(false);
    setTrocandoPara(null);
    if (resposta.sucesso && resposta.dados) {
      aplicar(resposta.dados);
      mostrarToast(resposta.mensagem);
      return;
    }
    if ((resposta.dados as { codigo?: string } | null)?.codigo === "sem_assinatura") setSemAssinaturaNoAsaas(true);
    mostrarToast(resposta.mensagem, true);
  }

  async function cancelar() {
    setOcupado(true);
    const resposta = await Api.cancelarAssinatura();
    setOcupado(false);
    setCancelando(false);
    if (resposta.sucesso && resposta.dados) {
      aplicar(resposta.dados);
      mostrarToast(resposta.mensagem);
      return;
    }
    if ((resposta.dados as { codigo?: string } | null)?.codigo === "sem_assinatura") setSemAssinaturaNoAsaas(true);
    mostrarToast(resposta.mensagem, true);
  }

  function aoAssinar(nova: SituacaoDoPlano, mensagem: string) {
    setEscolhido(null);
    setSemAssinaturaNoAsaas(false);
    aplicar(nova);
    mostrarToast(mensagem);
  }

  return (
    <>
      <section className="panel secao" aria-labelledby="plano-atual">
        <div className="panel-head">
          <h2 id="plano-atual">Plano da escola</h2>
          {cobranca && <span className={CLASSE_SITUACAO[situacao.situacao]}>{ROTULOS_SITUACAO_ASSINATURA[situacao.situacao]}</span>}
        </div>
        <p className="results-caption">{descricaoDaSituacao(situacao)}</p>
        {cobranca && (
          <dl className="lista-dados">
            <div>
              <dt>Em uso hoje</dt>
              <dd>
                {NOMES_DOS_PLANOS[situacao.plano_efetivo]} ·{" "}
                {situacao.recursos.envio_automatico ? "avisos às famílias saem sozinhos" : "avisos às famílias pela escola, com um clique"}
              </dd>
            </div>
            {situacao.recursos.software_desktop !== undefined && (
              <div>
                <dt>Software desktop</dt>
                <dd>
                  {situacao.recursos.software_desktop
                    ? "liberado para a equipe (Windows)"
                    : "faz parte do Pro: no Básico, a escola usa pelo site e pelo tablet"}
                </dd>
              </div>
            )}
            {viva && (
              <div>
                <dt>Cobrança</dt>
                <dd>{NOMES_DOS_CICLOS[ciclo]}</dd>
              </div>
            )}
            {typeof situacao.limite_contas === "number" && (
              <div>
                <dt>Contas na equipe</dt>
                <dd>até {situacao.limite_contas} contas ativas (gestão e coordenação)</dd>
              </div>
            )}
            {situacao.vencimento && (
              <div>
                <dt>Próximo vencimento</dt>
                <dd>{formatarData(situacao.vencimento)}</dd>
              </div>
            )}
            {situacao.pago_ate && (
              <div>
                <dt>Pago até</dt>
                <dd>{formatarData(situacao.pago_ate)}</dd>
              </div>
            )}
            {situacao.em_teste && situacao.teste_ate && (
              <div>
                <dt>Período de teste</dt>
                <dd>até {formatarData(situacao.teste_ate)}</dd>
              </div>
            )}
            {situacao.acesso === "liberado" && situacao.acesso_ate && (
              <div>
                <dt>Acesso garantido até</dt>
                <dd>{formatarData(situacao.acesso_ate)}</dd>
              </div>
            )}
            {gestao && situacao.pagador && (
              <div>
                <dt>Quem paga</dt>
                <dd>
                  {situacao.pagador.nome}
                  {situacao.pagador.cpf_cnpj ? ` · ${situacao.pagador.cpf_cnpj}` : ""}
                  {situacao.pagador.email ? ` · ${situacao.pagador.email}` : ""}
                </dd>
              </div>
            )}
          </dl>
        )}

        {aPagar && (
          <>
            {situacao.link_pagamento ? (
              <p className="results-caption">
                Na página de pagamento (Asaas) a escola escolhe <b>Pix ou boleto</b> (ou cartão). Depois de pagar, volte para esta
                aba: a situação se atualiza sozinha em alguns instantes.
              </p>
            ) : (
              <p className="results-caption">O link para pagar a {COBRANCAS_DOS_CICLOS[ciclo]} aparece aqui em instantes. Clique em Atualizar.</p>
            )}
          </>
        )}

        <div className="plano-cartao-acoes">
          {aPagar && situacao.link_pagamento && (
            <a href={situacao.link_pagamento} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              Pagar agora
              <span className="sr-only"> (abre a página de pagamento em outra aba)</span>
            </a>
          )}
          <button type="button" className="btn" onClick={atualizar} disabled={atualizando} aria-busy={atualizando}>
            <Icon name="refresh" /> {atualizando ? "Atualizando…" : "Atualizar"}
          </button>
          {gestao && viva && (
            <button type="button" className="btn btn-danger" onClick={() => setCancelando(true)}>
              Cancelar a assinatura
            </button>
          )}
        </div>
        {!gestao && cobranca && <p className="panel-meta">Só a gestão da escola escolhe o plano e faz o pagamento.</p>}
        {gestao && viva && (
          <p className="panel-meta">
            Para passar de {ciclo === "anual" ? "anual para mensal" : "mensal para anual"}, cancele a assinatura e assine de novo
            escolhendo a outra forma de cobrança.
          </p>
        )}
      </section>

      {!cobranca && (
        <div className="aviso-plano" role="status">
          <Icon name="info" />
          <span>A cobrança ainda não foi ligada: nada a pagar por enquanto. Os planos abaixo valem quando ela for ligada.</span>
        </div>
      )}

      {!viva && !cortesia && (
        <div className="abas-conta" role="radiogroup" aria-label="Forma de cobrança">
          {CICLOS.map((opcao) => (
            <button
              key={opcao}
              type="button"
              role="radio"
              aria-checked={cicloEscolhido === opcao}
              className={`filter-pill${cicloEscolhido === opcao ? " active" : ""}`}
              onClick={() => setCicloEscolhido(opcao)}
            >
              {NOMES_DOS_CICLOS[opcao]}
            </button>
          ))}
        </div>
      )}

      <div className="plano-cartoes">
        {PLANOS.map((plano) => {
          const atual = planoAtual === plano;
          const pendente = situacao.plano_pendente === plano;
          return (
            <section key={plano} className={`panel plano-cartao${atual ? " plano-cartao--atual" : ""}`} aria-labelledby={`plano-${plano}`}>
              <div className="plano-cartao-topo">
                <h3 id={`plano-${plano}`}>{NOMES_DOS_PLANOS[plano]}</h3>
                {atual && <span className="badge badge--pendente">Plano atual</span>}
                {pendente && <span className="badge badge--atencao">Troca pedida</span>}
              </div>
              <p className="plano-preco">
                {formatarPreco(precoDe(plano))} <small>{ciclo === "anual" ? "por ano" : "por mês"}, por escola</small>
              </p>
              {ciclo === "anual" && economiaDoAnual(situacao.planos, plano) > 0 && (
                <p className="panel-meta">
                  Economia de {formatarPreco(economiaDoAnual(situacao.planos, plano))} por ano em relação a 12 mensalidades de{" "}
                  {formatarPreco(precoDoPlano(situacao.planos, plano, "mensal"))}.
                </p>
              )}
              <ul className="plano-recursos">
                {textosDoPlano(situacao.planos, plano).map((recurso) => (
                  <li key={recurso}>
                    <Icon name="check" />
                    <span>{recurso}</span>
                  </li>
                ))}
              </ul>
              {gestao && cobranca && (
                <div className="plano-cartao-acoes">
                  {podeAssinar && (
                    <button
                      type="button"
                      className={escolhido === plano ? "btn btn-primary" : "btn"}
                      aria-pressed={escolhido === plano}
                      onClick={() => setEscolhido(plano)}
                    >
                      Escolher o {NOMES_DOS_PLANOS[plano]} {ciclo === "anual" ? "anual" : "mensal"}
                    </button>
                  )}
                  {viva && !atual && !pendente && (
                    <button type="button" className="btn" onClick={() => setTrocandoPara(plano)}>
                      Trocar para o {NOMES_DOS_PLANOS[plano]}
                    </button>
                  )}
                  {viva && atual && situacao.plano_pendente !== null && (
                    <button type="button" className="btn" onClick={() => setTrocandoPara(plano)}>
                      Continuar no {NOMES_DOS_PLANOS[plano]} (desfazer a troca)
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {podeAssinar && escolhido && (
        <FormularioAssinatura
          plano={escolhido}
          ciclo={cicloEscolhido}
          preco={precoDe(escolhido)}
          pagador={situacao.pagador ?? null}
          aoCancelar={() => setEscolhido(null)}
          aoAssinar={aoAssinar}
        />
      )}

      <Modal
        titulo={trocandoPara ? `Trocar para o ${NOMES_DOS_PLANOS[trocandoPara]}?` : ""}
        aberto={trocandoPara !== null}
        onFechar={() => setTrocandoPara(null)}
      >
        {trocandoPara && <p className="results-caption">{textoDaTroca(situacao, trocandoPara, formatarPreco(precoDe(trocandoPara)), ciclo)}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setTrocandoPara(null)} disabled={ocupado}>
            Voltar
          </button>
          <button type="button" className="btn btn-primary" onClick={() => trocandoPara && trocar(trocandoPara)} disabled={ocupado} aria-busy={ocupado}>
            {ocupado ? "Trocando…" : "Confirmar"}
          </button>
        </div>
      </Modal>

      <Modal titulo="Cancelar a assinatura?" aberto={cancelando} onFechar={() => setCancelando(false)}>
        <p className="results-caption">
          As cobranças em aberto são canceladas no Asaas. A escola continua usando o BioFrequência
          {situacao.pago_ate ? ` até ${formatarData(situacao.pago_ate)} (fim do período já pago)` : " até o fim do período já pago"}; depois, o
          acesso fica bloqueado até a escola assinar de novo. Nenhum dado é apagado.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setCancelando(false)} disabled={ocupado}>
            Manter a assinatura
          </button>
          <button type="button" className="btn btn-danger" onClick={cancelar} disabled={ocupado} aria-busy={ocupado}>
            {ocupado ? "Cancelando…" : "Cancelar a assinatura"}
          </button>
        </div>
      </Modal>
    </>
  );
}

/** O que acontece com a troca, como a API faz (assinatura/trocarPlano.php). */
function textoDaTroca(situacao: SituacaoDoPlano, plano: PlanoEscola, preco: string, ciclo: CicloAssinatura): string {
  if (situacao.plano_pendente !== null && plano === situacao.plano) {
    return `A troca pedida é desfeita e a escola continua no ${NOMES_DOS_PLANOS[plano]}.`;
  }
  if (situacao.situacao === "aguardando_pagamento") {
    return `A troca vale na hora: a ${COBRANCAS_DOS_CICLOS[ciclo]} em aberto passa a ser ${preco}.`;
  }
  if (ciclo === "anual") {
    const atual = NOMES_DOS_PLANOS[situacao.plano ?? situacao.plano_efetivo];
    return (
      `Na assinatura anual, a troca vale na renovação: a escola continua no ${atual}` +
      `${situacao.pago_ate ? ` até ${formatarData(situacao.pago_ate)}` : " até o fim do ano já pago"} e a próxima anuidade ` +
      `já vem com o valor do ${NOMES_DOS_PLANOS[plano]} (${preco}). O ${NOMES_DOS_PLANOS[plano]} começa quando ela for paga.`
    );
  }
  if (plano === "pro") {
    return `O Pro começa a valer quando a mensalidade de ${preco} for paga. Até lá, a escola continua no Básico.`;
  }
  return (
    `O Pro continua${situacao.pago_ate ? ` até ${formatarData(situacao.pago_ate)}` : " até o fim do período já pago"} e a próxima ` +
    `mensalidade já vem com o valor do Básico (${preco}). Depois disso, os avisos não saem mais sozinhos: ficam em Notificações ` +
    'e saem pelo WhatsApp e pelo e-mail do BioFrequência quando alguém da equipe clica em "Enviar".'
  );
}

function FormularioAssinatura({
  plano,
  ciclo,
  preco,
  pagador,
  aoCancelar,
  aoAssinar,
}: {
  plano: PlanoEscola;
  ciclo: CicloAssinatura;
  preco: number;
  pagador: SituacaoDoPlano["pagador"] | null;
  aoCancelar: () => void;
  aoAssinar: (situacao: SituacaoDoPlano, mensagem: string) => void;
}) {
  const [nome, setNome] = useState(pagador?.nome ?? "");
  const [documento, setDocumento] = useState("");
  const [email, setEmail] = useState(pagador?.email ?? "");
  const [erro, setErro] = useState<{ campo: keyof PedidoDeAssinatura | null; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function assinar(evento: FormEvent) {
    evento.preventDefault();
    const pedido: PedidoDeAssinatura = { plano, ciclo, nome: nome.trim(), cpf_cnpj: digitosDoDocumento(documento), email: email.trim() };
    const invalido = erroDoPedido(pedido);
    if (invalido) {
      setErro(invalido);
      return;
    }
    setEnviando(true);
    const resposta = await Api.assinarPlano(pedido);
    setEnviando(false);
    if (resposta.sucesso && resposta.dados) {
      aoAssinar(resposta.dados, resposta.mensagem);
      return;
    }
    const campo = (resposta.dados as { campo?: keyof PedidoDeAssinatura } | null)?.campo ?? null;
    setErro({ campo, texto: resposta.mensagem });
  }

  const ajuda = (campo: keyof PedidoDeAssinatura) => (erro?.campo === campo ? "assinatura-erro" : undefined);

  return (
    <form className="panel secao" onSubmit={assinar} noValidate aria-labelledby="assinar-titulo">
      <div className="panel-head">
        <h2 id="assinar-titulo">
          Assinar o {NOMES_DOS_PLANOS[plano]} {ciclo} · {formatarPreco(preco)}
          {SUFIXOS_DOS_CICLOS[ciclo]}
        </h2>
      </div>
      <p className="results-caption">
        Informe quem paga a {COBRANCAS_DOS_CICLOS[ciclo]}. Escolas públicas costumam pagar pelo <b>CNPJ da APM</b>. O pagamento é por{" "}
        <b>Pix ou boleto</b> (ou cartão), na página segura do Asaas; a primeira {COBRANCAS_DOS_CICLOS[ciclo]} vence em 3 dias.
      </p>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor="assinatura-nome">Nome de quem paga</label>
          <input
            id="assinatura-nome"
            autoComplete="organization"
            maxLength={100}
            placeholder="APM da E.E. ..."
            value={nome}
            aria-invalid={erro?.campo === "nome"}
            aria-describedby={ajuda("nome")}
            onChange={(e) => {
              setNome(e.target.value);
              setErro(null);
            }}
          />
        </div>
        <div className="modal-field">
          <label htmlFor="assinatura-documento">CNPJ da APM (ou CPF)</label>
          <input
            id="assinatura-documento"
            inputMode="numeric"
            autoComplete="off"
            placeholder="00.000.000/0000-00"
            value={documento}
            aria-invalid={erro?.campo === "cpf_cnpj"}
            aria-describedby={ajuda("cpf_cnpj")}
            onChange={(e) => {
              setDocumento(e.target.value);
              setErro(null);
            }}
          />
        </div>
      </div>
      <div className="modal-field">
        <label htmlFor="assinatura-email">E-mail que recebe as cobranças</label>
        <input
          id="assinatura-email"
          type="email"
          autoComplete="email"
          maxLength={150}
          placeholder="apm@escola.sp.gov.br"
          value={email}
          aria-invalid={erro?.campo === "email"}
          aria-describedby={ajuda("email")}
          onChange={(e) => {
            setEmail(e.target.value);
            setErro(null);
          }}
        />
      </div>
      {erro && (
        <p className="field-error show" role="alert" id="assinatura-erro">
          {erro.texto}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={aoCancelar} disabled={enviando}>
          Voltar
        </button>
        <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
          {enviando ? "Assinando…" : `Assinar o ${NOMES_DOS_PLANOS[plano]}`}
        </button>
      </div>
    </form>
  );
}
