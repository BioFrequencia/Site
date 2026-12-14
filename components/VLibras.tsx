"use client";

import Script from "next/script";

declare global {
  interface Window {
    VLibras?: { Widget: new (url: string) => unknown };
  }
}

// O plugin desenha o botão dentro de um shadow DOM (#vlibras-access-wrapper)
// com position: fixed no meio da lateral direita, onde cobria o conteúdo. O
// CSS da página não alcança esse estilo, então uma regra é acrescentada lá
// dentro: o botão vai para o canto de baixo, acima da barra do celular
// (--vlibras-baixo e --vlibras-direita, em app/globals.css). A camada fica
// abaixo das janelas de diálogo pela regra de #vlibras-access-wrapper lá.
const ESTILO_DO_BOTAO = `
  #vlibras-access {
    top: auto !important;
    bottom: var(--vlibras-baixo, 16px) !important;
    right: var(--vlibras-direita, 16px) !important;
  }
`;

function posicionarBotao(tentativas = 50) {
  const raiz = document.getElementById("vlibras-access-wrapper")?.shadowRoot;
  if (raiz) {
    if (!raiz.querySelector("style[data-biofrequencia]")) {
      const estilo = document.createElement("style");
      estilo.dataset.biofrequencia = "";
      estilo.textContent = ESTILO_DO_BOTAO;
      raiz.appendChild(estilo);
    }
    return;
  }
  if (tentativas > 0) window.setTimeout(() => posicionarBotao(tentativas - 1), 200);
}

// VLibras, do Governo Federal: traduz o texto da página para Libras.
// O plugin atual cria o próprio botão no <body>; basta iniciar o Widget.
// https://www.gov.br/governodigital/pt-br/acessibilidade-e-usuario/vlibras
export function VLibras() {
  return (
    <Script
      src="https://vlibras.gov.br/app/vlibras-plugin.js"
      strategy="lazyOnload"
      onLoad={() => {
        if (!window.VLibras) return;
        new window.VLibras.Widget("https://vlibras.gov.br/app");
        posicionarBotao();
      }}
    />
  );
}
