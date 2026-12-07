"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { avisoDoPlano, escolaBloqueada, TELA_DO_PLANO, TEXTO_BLOQUEIO_EQUIPE } from "@/lib/plano";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

/**
 * O aviso do plano no topo do painel: escola bloqueada (com o motivo da
 * API), período de teste, primeira mensalidade em aberto, mensalidade em
 * atraso na carência e assinatura cancelada. Só a gestão ganha os botões
 * de pagar e de ver o plano.
 */
export function AvisoDoPlano() {
  const { plano } = useAuth();
  const caminho = usePathname();
  if (!plano) return null;
  const naTelaDaEscola = caminho === "/escola";

  if (escolaBloqueada(plano)) {
    return (
      <div className="aviso-plano aviso-plano--perigo" role="alert">
        <Icon name="lock" />
        <div className="aviso-plano-texto">
          <span>{plano.mensagem_acesso ?? "O acesso da escola ao BioFrequência está bloqueado. Nenhum dado foi apagado."}</span>
          {plano.pode_gerenciar && !naTelaDaEscola && (
            <div className="aviso-plano-acoes">
              <Link href={TELA_DO_PLANO} className="btn btn-sm btn-primary">
                Ver o plano e pagar
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const aviso = avisoDoPlano(plano);
  if (!aviso) return null;
  return (
    <div className={`aviso-plano aviso-plano--${aviso.nivel}`} role="status">
      <Icon name={aviso.nivel === "info" ? "info" : "warningCircle"} />
      <div className="aviso-plano-texto">
        <span>{aviso.texto}</span>
        {(aviso.pagar || (aviso.verPlano && !naTelaDaEscola)) && (
          <div className="aviso-plano-acoes">
            {aviso.pagar && plano.link_pagamento && (
              <a href={plano.link_pagamento} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary">
                Pagar agora
                <span className="sr-only"> (abre a página de pagamento em outra aba)</span>
              </a>
            )}
            {aviso.verPlano && !naTelaDaEscola && (
              <Link href={TELA_DO_PLANO} className="btn btn-sm">
                Ver o plano
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tela de quem não é da gestão quando a escola está bloqueada: o que
 * aconteceu, a quem pedir e a saída. Minha conta e Suporte continuam
 * abertos (a API também os deixa).
 */
export function EscolaBloqueada() {
  const { coordenacao, plano, logout, recarregarPlano } = useAuth();
  const [conferindo, setConferindo] = useState(false);

  async function conferir() {
    setConferindo(true);
    await recarregarPlano();
    setConferindo(false);
  }

  return (
    <main className="tela-bloqueio" id="conteudo">
      <section className="panel tela-bloqueio-cartao" aria-labelledby="titulo-bloqueio">
        <div className="tela-bloqueio-marca">
          <Logo tamanho={30} />
          BioFrequência
        </div>
        <h1 id="titulo-bloqueio">
          <Icon name="lock" /> Acesso da escola bloqueado
        </h1>
        <p className="tela-bloqueio-principal">{TEXTO_BLOQUEIO_EQUIPE}</p>
        {plano?.mensagem_acesso && <p className="results-caption">{plano.mensagem_acesso}</p>}
        <p className="results-caption">
          Nenhum dado da escola foi apagado: assim que o plano for regularizado, tudo volta como estava.
          {coordenacao?.nome_escola ? ` Escola: ${coordenacao.nome_escola}.` : ""}
        </p>
        <div className="tela-bloqueio-acoes">
          <button type="button" className="btn btn-primary" onClick={conferir} disabled={conferindo} aria-busy={conferindo}>
            <Icon name="refresh" /> {conferindo ? "Conferindo…" : "Já foi regularizado? Conferir de novo"}
          </button>
          <button type="button" className="btn" onClick={logout}>
            <Icon name="logout" /> Sair
          </button>
        </div>
        <p className="panel-meta tela-bloqueio-links">
          <Link href="/conta">Minha conta</Link> · <Link href="/suporte">Falar com o suporte</Link>
        </p>
      </section>
    </main>
  );
}
