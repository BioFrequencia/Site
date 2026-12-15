"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import {
  acaoDoPlano,
  anualPorMes,
  COBRANCAS_DOS_CICLOS,
  descricaoDaSituacao,
  digitosDoDocumento,
  economiaDoAnual,
  erroDoPedido,
  formatarPreco,
  formatarPrecoCurto,
  NOMES_DOS_CICLOS,
  NOMES_DOS_PLANOS,
  planoDaSituacao,
  precoCheioDoAnual,
  precoDoPlano,
  ROTULOS_SITUACAO_ASSINATURA,
  SUFIXOS_DOS_CICLOS,
  temAssinaturaViva,
  TEXTO_BLOQUEIO_EQUIPE,
  textoEmUsoHoje,
  textosDoPlano,
} from "@/lib/plano";
import type { CicloAssinatura, PedidoDeAssinatura, PlanoEscola, SituacaoAssinatura, SituacaoDoPlano } from "@/lib/types";
import { Esqueleto } from "./Esqueleto";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

const PLANOS: PlanoEscola[] = ["basico", "pro"];
const CICLOS: CicloAssinatura[] = ["mensal", "anual"];
const PLANO_EM_DESTAQUE: PlanoEscola = "pro";

const CLASSE_SITUACAO: Record<SituacaoAssinatura, string> = {
  sem_assinatura: "badge badge--neutral",
  aguardando_pagamento: "badge badge--atencao",
  ativa: "badge badge--enviada",
  em_atraso: "badge badge--erro",
  cancelada: "badge badge--neutral",
  cortesia: "badge badge--enviada",
};

/**
 * A situação do plano (assinatura/situacao.php), lida de novo sozinha ao
 * voltar para a aba (depois de pagar na página do Asaas, em outra aba).
 * aplicar: guarda a situação nova e atualiza o plano da sessão.
 */
function useSituacaoDoPlano() {
  const { atualizarPlano } = useAuth();
  const [situacao, setSituacao] = useState<SituacaoDoPlano | null>(null);
  const [erro, setErro] = useState<string | null>(null);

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
    function aoVoltar() {
      if (document.visibilityState === "visible") void carregar(true);
    }
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  return { situacao, erro, aplicar, carregar };
}

/** O botão "Atualizar status": lê a situação de novo, com o ícone girando enquanto lê. */
function BotaoAtualizarStatus({ carregar }: { carregar: () => Promise<void> }) {
  const [atualizando, setAtualizando] = useState(false);
  async function atualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }
  return (
    <button type="button" className="btn" onClick={atualizar} disabled={atualizando} aria-busy={atualizando}>
      <span className={atualizando ? "icone-girando" : undefined} aria-hidden="true">
        <Icon name="refresh" />
      </span>
      {atualizando ? "Atualizando…" : "Atualizar status"}
    </button>
  );
}

/** Pagar agora: a página do Asaas em outra aba (só a gestão, com cobrança em aberto). */
function precisaPagar(s: SituacaoDoPlano, viva: boolean): boolean {
  return s.pode_gerenciar && s.cobranca_ativa && viva && (s.situacao !== "ativa" || s.acesso === "bloqueado");
}

function BotaoPagar({ link }: { link: string }) {
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
      Pagar agora
      <span className="sr-only"> (abre a página de pagamento em outra aba)</span>
    </a>
  );
}

/**
 * Escola > Plano: o resumo do plano da escola e, para a gestão, o botão
 * que abre o modal dos planos (assinar, trocar de plano ou de forma de
 * cobrança e cancelar). O resto da equipe só vê.
 */
export function AbaPlano() {
  const { situacao, erro, aplicar, carregar } = useSituacaoDoPlano();
  const [modalAberto, setModalAberto] = useState(false);

  if (erro) return <div className="error-block">{erro}</div>;
  if (!situacao) return <Esqueleto variante="cartoes" texto="Carregando o plano da escola…" />;

  const gestao = situacao.pode_gerenciar;
  const cobranca = situacao.cobranca_ativa;
  const viva = temAssinaturaViva(situacao.situacao);
  const ciclo: CicloAssinatura = situacao.ciclo ?? "mensal";
  const aPagar = precisaPagar(situacao, viva);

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
            {viva && situacao.plano && (
              <div>
                <dt>Plano</dt>
                <dd>
                  {NOMES_DOS_PLANOS[situacao.plano]} · {NOMES_DOS_CICLOS[ciclo].toLowerCase()}
                </dd>
              </div>
            )}
            <div>
              <dt>Em uso hoje</dt>
              <dd>{textoEmUsoHoje(situacao)}</dd>
            </div>
            {situacao.recursos.software_desktop !== undefined && situacao.acesso !== "bloqueado" && (
              <div>
                <dt>Software desktop</dt>
                <dd>
                  {situacao.recursos.software_desktop
                    ? "liberado para a equipe (Windows)"
                    : "faz parte do Pro: no Básico, a escola usa pelo site e pelo tablet"}
                </dd>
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
                <dt>Próxima cobrança</dt>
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
          <p className="results-caption">
            {situacao.link_pagamento
              ? "Na página de pagamento (Asaas) a escola escolhe Pix, boleto ou cartão. Depois de pagar, volte para esta aba: a situação se atualiza sozinha."
              : `O link para pagar a ${COBRANCAS_DOS_CICLOS[ciclo]} aparece aqui em instantes. Clique em "Atualizar status".`}
          </p>
        )}

        <div className="plano-cartao-acoes">
          {aPagar && situacao.link_pagamento && <BotaoPagar link={situacao.link_pagamento} />}
          <button type="button" className={aPagar ? "btn" : "btn btn-primary"} onClick={() => setModalAberto(true)}>
            <Icon name="sliders" /> {gestao && cobranca ? (viva ? "Gerenciar plano" : "Escolher um plano") : "Ver os planos"}
          </button>
          <BotaoAtualizarStatus carregar={() => carregar()} />
        </div>
        {!gestao && cobranca && <p className="panel-meta">Só a gestão da escola escolhe o plano e faz o pagamento.</p>}
      </section>

      <ModalPlanos aberto={modalAberto} onFechar={() => setModalAberto(false)} situacao={situacao} aplicar={aplicar} carregar={carregar} />
    </>
  );
}

/**
 * A escola bloqueada: o modal dos planos sem como fechar. A gestão assina
 * ou paga por ele; o resto da equipe vê os planos e o aviso. Sempre com
 * "Sair" e o suporte (Suporte e Minha conta seguem abertos).
 */
export function PlanosBloqueados() {
  const { situacao, erro, aplicar, carregar } = useSituacaoDoPlano();
  if (situacao) return <ModalPlanos aberto bloqueado situacao={situacao} aplicar={aplicar} carregar={carregar} />;
  return (
    <Modal titulo="Acesso da escola bloqueado" aberto fechavel={false} className="modal--planos" footer={<RodapeBloqueado carregar={carregar} />}>
      {erro ? <div className="error-block">{erro}</div> : <Esqueleto variante="cartoes" texto="Carregando os planos…" />}
    </Modal>
  );
}

function RodapeBloqueado({ carregar }: { carregar: () => Promise<void> }) {
  const { logout } = useAuth();
  return (
    <>
      <Link href="/suporte" className="btn">
        <Icon name="headset" /> Falar com o suporte
      </Link>
      <BotaoAtualizarStatus carregar={carregar} />
      <button type="button" className="btn" onClick={logout}>
        <Icon name="logout" /> Sair
      </button>
    </>
  );
}

/** Os preços do plano no ciclo: no anual, o cheio (12 mensalidades) riscado, o anual e quanto economiza. */
function PrecoDoPlano({ situacao, plano, ciclo }: { situacao: SituacaoDoPlano; plano: PlanoEscola; ciclo: CicloAssinatura }) {
  const preco = precoDoPlano(situacao.planos, plano, ciclo);
  if (preco === null) return <p className="panel-meta">Preço indisponível no momento. Clique em &quot;Atualizar status&quot;.</p>;
  const cheio = precoCheioDoAnual(situacao.planos, plano);
  const economia = economiaDoAnual(situacao.planos, plano);
  const porMes = anualPorMes(situacao.planos, plano);
  const anualComDesconto = ciclo === "anual" && cheio !== null && economia > 0;
  return (
    // A chave pelo ciclo refaz a entrada suave ao trocar Mensal/Anual.
    <div key={ciclo} className="plano-preco-bloco">
      <p className="plano-preco">
        {anualComDesconto && (
          <s className="plano-preco-cheio">
            <span className="sr-only">de </span>
            {formatarPrecoCurto(cheio)}
            <span className="sr-only"> por </span>
          </s>
        )}{" "}
        {formatarPrecoCurto(preco)}
        <small>{SUFIXOS_DOS_CICLOS[ciclo]}, por escola</small>
      </p>
      {anualComDesconto && porMes !== null && (
        <p className="plano-economia">
          equivale a {formatarPrecoCurto(porMes)}/mês, economia de {formatarPrecoCurto(economia)}
        </p>
      )}
    </div>
  );
}

/**
 * O modal dos planos: faixa da marca no topo, Mensal/Anual, os dois
 * planos lado a lado (o Pro em destaque) e o que a gestão pode fazer com
 * cada um. bloqueado: não fecha (sem X, Esc nem clique fora).
 */
export function ModalPlanos({
  aberto,
  onFechar,
  bloqueado = false,
  situacao,
  aplicar,
  carregar,
}: {
  aberto: boolean;
  onFechar?: () => void;
  bloqueado?: boolean;
  situacao: SituacaoDoPlano;
  aplicar: (nova: SituacaoDoPlano) => void;
  carregar: () => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const [cicloEscolhido, setCicloEscolhido] = useState<CicloAssinatura>(situacao.ciclo ?? "mensal");
  const [escolhido, setEscolhido] = useState<PlanoEscola | null>(null);
  const [trocandoPara, setTrocandoPara] = useState<PlanoEscola | null>(null);
  const [trocandoCiclo, setTrocandoCiclo] = useState<CicloAssinatura | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // A API disse que não há assinatura para trocar (ex.: paga por fora): mostra o "assinar".
  const [semAssinaturaNoAsaas, setSemAssinaturaNoAsaas] = useState(false);

  const gestao = situacao.pode_gerenciar;
  const cobranca = situacao.cobranca_ativa;
  const viva = temAssinaturaViva(situacao.situacao) && !semAssinaturaNoAsaas;
  const cortesia = situacao.situacao === "cortesia";
  const cicloAtual: CicloAssinatura = situacao.ciclo ?? "mensal";
  const ciclo = cicloEscolhido;
  const aPagar = precisaPagar(situacao, viva);
  const titulo = bloqueado ? (gestao ? "Escolha um plano para continuar" : "Acesso da escola bloqueado") : "Planos do BioFrequência";

  async function executar(chamada: () => ReturnType<typeof Api.trocarPlano>, aoTerminar: () => void) {
    setOcupado(true);
    const resposta = await chamada();
    setOcupado(false);
    aoTerminar();
    if (resposta.sucesso && resposta.dados) {
      aplicar(resposta.dados);
      // O cancelamento avisa por quanto tempo os dados ficam guardados (LGPD).
      const retencao = (resposta.dados as { retencao?: string }).retencao;
      mostrarToast(retencao ? `${resposta.mensagem} ${retencao}` : resposta.mensagem);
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

  const rodape = bloqueado ? (
    <RodapeBloqueado carregar={carregar} />
  ) : (
    <button type="button" className="btn" onClick={onFechar}>
      Fechar
    </button>
  );

  return (
    <>
      <Modal titulo={titulo} aberto={aberto} onFechar={onFechar} fechavel={!bloqueado} className="modal--planos" footer={rodape}>
        {bloqueado && (
          <div className="aviso-plano aviso-plano--perigo planos-bloqueio" role="status">
            <Icon name="lock" />
            <span>
              {gestao ? situacao.mensagem_acesso || "O acesso da escola está bloqueado até um plano ser pago." : TEXTO_BLOQUEIO_EQUIPE} Nenhum
              dado foi apagado: assim que o plano for regularizado, tudo volta como estava.
            </span>
          </div>
        )}

        {cobranca && (viva || cortesia) && (
          <dl className="lista-dados planos-resumo">
            <div>
              <dt>Plano atual</dt>
              <dd>
                {cortesia ? "Pro · cortesia" : `${NOMES_DOS_PLANOS[situacao.plano ?? situacao.plano_efetivo]} · ${NOMES_DOS_CICLOS[cicloAtual].toLowerCase()}`}
              </dd>
            </div>
            {viva && situacao.vencimento && (
              <div>
                <dt>Próxima cobrança</dt>
                <dd>{formatarData(situacao.vencimento)}</dd>
              </div>
            )}
          </dl>
        )}
        {cobranca && (viva || cortesia) && <p className="results-caption">{descricaoDaSituacao(situacao)}</p>}
        {cortesia && gestao && (
          <p className="results-caption">Quando quiser, a escola pode assinar um plano, mensal ou anual: a cortesia continua até a assinatura começar.</p>
        )}
        {aPagar && situacao.link_pagamento && (
          <div className="plano-cartao-acoes planos-pagar">
            <BotaoPagar link={situacao.link_pagamento} />
            <span className="panel-meta">Pix, boleto ou cartão. Depois de pagar, a situação se atualiza sozinha ao voltar para esta aba.</span>
          </div>
        )}
        {!cobranca && (
          <div className="aviso-plano" role="status">
            <Icon name="info" />
            <span>A cobrança ainda não foi ligada: nada a pagar por enquanto. Os planos abaixo valem quando ela for ligada.</span>
          </div>
        )}

        <div className="abas-conta planos-ciclos" role="radiogroup" aria-label="Forma de cobrança">
          {CICLOS.map((opcao) => (
            <button
              key={opcao}
              type="button"
              role="radio"
              aria-checked={ciclo === opcao}
              className={`filter-pill${ciclo === opcao ? " active" : ""}`}
              onClick={() => {
                setCicloEscolhido(opcao);
                setEscolhido(null);
              }}
            >
              {NOMES_DOS_CICLOS[opcao]}
            </button>
          ))}
        </div>

        <div className="plano-cartoes">
          {PLANOS.map((plano) => {
            const acao = acaoDoPlano(situacao, plano, ciclo, viva);
            const destaque = plano === PLANO_EM_DESTAQUE;
            const precoNoCiclo = precoDoPlano(situacao.planos, plano, ciclo);
            const classe = ["panel", "plano-cartao", destaque && "plano-cartao--destaque", acao === "atual" && "plano-cartao--atual"]
              .filter(Boolean)
              .join(" ");
            return (
              <section key={plano} className={classe} aria-labelledby={`plano-${plano}`}>
                <div className="plano-cartao-topo">
                  <h3 id={`plano-${plano}`}>{NOMES_DOS_PLANOS[plano]}</h3>
                  <span className="plano-cartao-selos">
                    {destaque && <span className="badge plano-selo">Mais escolhido</span>}
                    {acao === "atual" && <span className="badge badge--pendente">Plano atual</span>}
                    {cortesia && plano === "pro" && <span className="badge badge--enviada">Cortesia</span>}
                    {viva && situacao.plano_pendente === plano && <span className="badge badge--atencao">Troca pedida</span>}
                  </span>
                </div>
                <PrecoDoPlano situacao={situacao} plano={plano} ciclo={ciclo} />
                <ul className="plano-recursos">
                  {textosDoPlano(situacao.planos, plano).map((recurso) => (
                    <li key={recurso}>
                      <Icon name="check" />
                      <span>{recurso}</span>
                    </li>
                  ))}
                </ul>
                {precoNoCiclo !== null && acao !== null && acao !== "atual" && (
                  <div className="plano-cartao-acoes">
                    {acao === "assinar" && (
                      <button
                        type="button"
                        className={escolhido === plano || destaque ? "btn btn-primary" : "btn"}
                        aria-pressed={escolhido === plano}
                        onClick={() => setEscolhido(plano)}
                      >
                        Assinar o {NOMES_DOS_PLANOS[plano]} {ciclo}
                      </button>
                    )}
                    {acao === "trocar_plano" && (
                      <button type="button" className="btn btn-primary" onClick={() => setTrocandoPara(plano)}>
                        Trocar para o {NOMES_DOS_PLANOS[plano]}
                      </button>
                    )}
                    {acao === "desfazer_troca" && (
                      <button type="button" className="btn" onClick={() => setTrocandoPara(plano)}>
                        Continuar no {NOMES_DOS_PLANOS[plano]} (desfazer a troca)
                      </button>
                    )}
                    {acao === "trocar_ciclo" && (
                      <button type="button" className="btn btn-primary" onClick={() => setTrocandoCiclo(ciclo)}>
                        Mudar para o {ciclo}
                      </button>
                    )}
                    {acao === "um_de_cada_vez" && (
                      <p className="panel-meta">
                        Troque um de cada vez: primeiro o plano (no {cicloAtual}), depois a forma de cobrança.
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {gestao && cobranca && escolhido && acaoDoPlano(situacao, escolhido, ciclo, viva) === "assinar" && (
          <FormularioAssinatura
            plano={escolhido}
            ciclo={ciclo}
            preco={precoDoPlano(situacao.planos, escolhido, ciclo) ?? 0}
            pagador={situacao.pagador ?? null}
            aoCancelar={() => setEscolhido(null)}
            aoAssinar={aoAssinar}
          />
        )}

        {gestao && viva && (
          <p className="panel-meta planos-cancelar">
            Mudar de plano ou de forma de cobrança vale a partir da próxima cobrança, sem cobrança proporcional.{" "}
            <button type="button" className="btn-link btn-link--perigo" onClick={() => setCancelando(true)}>
              Cancelar a assinatura
            </button>
          </p>
        )}
        {!gestao && cobranca && <p className="panel-meta">Só a gestão da escola escolhe o plano e faz o pagamento.</p>}
      </Modal>

      <Modal
        titulo={trocandoPara ? `Trocar para o ${NOMES_DOS_PLANOS[trocandoPara]}?` : ""}
        aberto={trocandoPara !== null}
        onFechar={() => setTrocandoPara(null)}
      >
        {trocandoPara && (
          <p className="results-caption">
            {textoDaTroca(situacao, trocandoPara, formatarPreco(precoDoPlano(situacao.planos, trocandoPara, cicloAtual) ?? 0), cicloAtual)}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setTrocandoPara(null)} disabled={ocupado}>
            Voltar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => trocandoPara && executar(() => Api.trocarPlano(trocandoPara), () => setTrocandoPara(null))}
            disabled={ocupado}
            aria-busy={ocupado}
          >
            {ocupado ? "Trocando…" : "Confirmar"}
          </button>
        </div>
      </Modal>

      <Modal
        titulo={trocandoCiclo ? `Mudar para o ${trocandoCiclo}?` : ""}
        aberto={trocandoCiclo !== null}
        onFechar={() => setTrocandoCiclo(null)}
      >
        {trocandoCiclo && <p className="results-caption">{textoDaTrocaDeCiclo(situacao, trocandoCiclo)}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setTrocandoCiclo(null)} disabled={ocupado}>
            Voltar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => trocandoCiclo && executar(() => Api.trocarCiclo(trocandoCiclo), () => setTrocandoCiclo(null))}
            disabled={ocupado}
            aria-busy={ocupado}
          >
            {ocupado ? "Mudando…" : "Confirmar"}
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
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => executar(() => Api.cancelarAssinatura(), () => setCancelando(false))}
            disabled={ocupado}
            aria-busy={ocupado}
          >
            {ocupado ? "Cancelando…" : "Cancelar a assinatura"}
          </button>
        </div>
      </Modal>
    </>
  );
}

/** O que acontece com a troca entre mensal e anual, como a API faz (assinatura/trocarCiclo.php). */
function textoDaTrocaDeCiclo(situacao: SituacaoDoPlano, ciclo: CicloAssinatura): string {
  const plano = situacao.plano_pendente ?? situacao.plano ?? situacao.plano_efetivo;
  const valor = precoDoPlano(situacao.planos, plano, ciclo);
  const preco = valor === null ? `o valor ${ciclo} do ${NOMES_DOS_PLANOS[plano]}` : `${formatarPreco(valor)}${SUFIXOS_DOS_CICLOS[ciclo]}`;
  if (situacao.situacao === "aguardando_pagamento") {
    return `A cobrança em aberto passa a ser de ${preco} (${NOMES_DOS_PLANOS[plano]} ${ciclo}). Não há cobrança proporcional.`;
  }
  const depois = situacao.pago_ate ? ` (depois de ${formatarData(situacao.pago_ate)})` : "";
  return (
    `O período já pago continua como está. A partir da próxima cobrança${depois}, a escola paga ${preco} ` +
    `(${NOMES_DOS_PLANOS[plano]} ${ciclo}). Não há cobrança proporcional.`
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
