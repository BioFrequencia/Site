"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { avisoDoPlano, escolaBloqueada, TELA_DO_PLANO } from "@/lib/plano";
import { Icon } from "./Icon";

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
