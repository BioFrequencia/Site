// Foco dentro das janelas de diálogo (components/Modal.tsx e o menu do
// celular): o que recebe o foco ao abrir, para onde o Tab leva e qual
// janela responde ao Esc quando uma abre por cima da outra. Funções puras,
// testadas em foco.test.ts.

/** Tudo que o Tab alcança. */
export const SELETOR_FOCAVEL = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(", ");

/** Campos de preenchimento: o primeiro deles recebe o foco quando a janela abre. */
export const SELETOR_CAMPO = [
  "[data-foco-inicial]",
  'input:not([disabled]):not([type="hidden"]):not([readonly])',
  "select:not([disabled])",
  "textarea:not([disabled]):not([readonly])",
].join(", ");

/**
 * Para onde o Tab leva quando está na borda da janela: do último volta ao
 * primeiro (e do primeiro, com Shift, vai ao último). Devolve null quando o
 * navegador pode seguir sozinho, porque o próximo ainda está dentro da janela.
 */
export function destinoDoTab<T>(focaveis: readonly T[], atual: T | null, voltando: boolean): T | null {
  if (focaveis.length === 0) return null;
  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];
  const indice = atual === null ? -1 : focaveis.indexOf(atual);
  if (indice === -1) return voltando ? ultimo : primeiro;
  if (voltando && indice === 0) return ultimo;
  if (!voltando && indice === focaveis.length - 1) return primeiro;
  return null;
}

/** Janelas abertas, da mais antiga à de cima: só a de cima responde ao Esc e prende o Tab. */
export function criarPilhaDeJanelas() {
  const pilha: symbol[] = [];
  return {
    abrir(janela: symbol) {
      if (!pilha.includes(janela)) pilha.push(janela);
    },
    fechar(janela: symbol) {
      const indice = pilha.indexOf(janela);
      if (indice !== -1) pilha.splice(indice, 1);
    },
    estaNoTopo(janela: symbol) {
      return pilha.length > 0 && pilha[pilha.length - 1] === janela;
    },
    get quantidade() {
      return pilha.length;
    },
  };
}
