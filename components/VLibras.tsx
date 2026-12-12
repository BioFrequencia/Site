"use client";

import Script from "next/script";

declare global {
  interface Window {
    VLibras?: { Widget: new (url: string) => unknown };
  }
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
        if (window.VLibras) new window.VLibras.Widget("https://vlibras.gov.br/app");
      }}
    />
  );
}
