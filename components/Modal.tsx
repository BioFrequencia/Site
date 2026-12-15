"use client";

import { useEffect, useEffectEvent, useId, useRef, type ReactNode, type RefObject } from "react";
import { Icon } from "./Icon";
import { SELETOR_CAMPO, SELETOR_FOCAVEL, criarPilhaDeJanelas, destinoDoTab } from "@/lib/foco";

const janelasAbertas = criarPilhaDeJanelas();
const SELETOR_JANELA = '[role="dialog"]';

// Último elemento focado fora das janelas: é para ele que o foco volta ao
// fechar. Precisa ser guardado antes de abrir, porque um campo com
// autoFocus já puxa o foco para dentro antes de a janela saber que abriu.
let ultimoFocoFora: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (evento) => {
    const alvo = evento.target;
    if (alvo instanceof HTMLElement && !alvo.closest(SELETOR_JANELA)) ultimoFocoFora = alvo;
  });
}

function focaveisDe(janela: HTMLElement): HTMLElement[] {
  return Array.from(janela.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL)).filter((el) => el.getClientRects().length > 0);
}

/**
 * Comportamento de janela de diálogo: ao abrir, o foco vai ao primeiro
 * campo (ou à própria janela); o Tab fica preso dentro dela; o Esc fecha só
 * a janela de cima; ao fechar, o foco volta para quem a abriu. A página
 * atrás não rola enquanto houver janela aberta.
 */
export function useJanelaDeDialogo(janela: RefObject<HTMLElement | null>, aberta: boolean, aoEsc?: () => void) {
  const responderEsc = useEffectEvent(() => aoEsc?.());

  useEffect(() => {
    const elemento = janela.current;
    if (!aberta || !elemento) return;
    const id = Symbol("janela");
    const focoAntes = document.activeElement instanceof HTMLElement && !elemento.contains(document.activeElement)
      ? document.activeElement
      : ultimoFocoFora;
    janelasAbertas.abrir(id);
    const rolagemAntes = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!elemento.contains(document.activeElement)) {
      const campo = Array.from(elemento.querySelectorAll<HTMLElement>(SELETOR_CAMPO)).find((el) => el.getClientRects().length > 0);
      (campo ?? elemento).focus();
    }

    function aoTeclar(evento: KeyboardEvent) {
      if (!janelasAbertas.estaNoTopo(id) || !elemento) return;
      if (evento.key === "Escape") {
        evento.preventDefault();
        responderEsc();
      } else if (evento.key === "Tab") {
        const focaveis = focaveisDe(elemento);
        if (focaveis.length === 0) {
          evento.preventDefault();
          elemento.focus();
          return;
        }
        const atual = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const destino = destinoDoTab(focaveis, atual, evento.shiftKey);
        if (destino) {
          evento.preventDefault();
          destino.focus();
        }
      }
    }
    document.addEventListener("keydown", aoTeclar);

    return () => {
      document.removeEventListener("keydown", aoTeclar);
      janelasAbertas.fechar(id);
      if (janelasAbertas.quantidade === 0) document.body.style.overflow = rolagemAntes;
      // Só devolve o foco se ele ficou perdido (na janela que fechou ou no
      // corpo da página): quem fechou navegando para outro campo fica lá.
      const ativo = document.activeElement;
      const perdido = !ativo || ativo === document.body || !ativo.isConnected || elemento.contains(ativo);
      if (perdido && focoAntes?.isConnected) focoAntes.focus();
    };
  }, [aberta, janela]);
}

/**
 * Janela de diálogo do painel. Cabeçalho e rodapé ficam fixos e só o corpo
 * rola; os botões de .modal-actions dentro do corpo (o padrão dos
 * formulários) também ficam presos embaixo (app/globals.css).
 * fechavel={false}: sem o X, sem Esc e sem fechar clicando fora - para o
 * que precisa de uma resposta antes de seguir.
 */
export function Modal({
  titulo,
  aberto,
  onFechar,
  children,
  footer,
  fechavel = true,
  className,
}: {
  titulo: string;
  aberto: boolean;
  onFechar?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  fechavel?: boolean;
  /** Classe a mais na janela (ex.: uma largura própria). */
  className?: string;
}) {
  const idTitulo = useId();
  const janela = useRef<HTMLDivElement>(null);
  // Fecha clicando fora só quando o clique começou fora: arrastar para
  // selecionar o texto de um campo e soltar no fundo não fecha a janela.
  const cliqueComecouFora = useRef(false);
  const fechar = fechavel ? onFechar : undefined;
  useJanelaDeDialogo(janela, aberto, fechar);

  if (!aberto) return null;

  return (
    <div
      className="modal-overlay open"
      onMouseDown={(evento) => {
        cliqueComecouFora.current = evento.target === evento.currentTarget;
      }}
      onClick={(evento) => {
        if (cliqueComecouFora.current && evento.target === evento.currentTarget) fechar?.();
      }}
    >
      {/* Leitores de tela anunciam como janela de diálogo, com o título. */}
      <div ref={janela} className={className ? `modal ${className}` : "modal"} role="dialog" aria-modal="true" aria-labelledby={idTitulo} tabIndex={-1}>
        <div className="modal-head">
          <h3 id={idTitulo}>{titulo}</h3>
          {fechar && (
            <button type="button" className="modal-close" onClick={fechar} aria-label="Fechar">
              <Icon name="x" />
            </button>
          )}
        </div>
        <div className="modal-corpo">{children}</div>
        {footer && <div className="modal-actions modal-rodape">{footer}</div>}
      </div>
    </div>
  );
}
