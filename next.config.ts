import type { NextConfig } from "next";

// Aviso no log de build da Vercel quando o deploy sai sem o endereço da
// API, ou com um endereço que só existe na máquina de quem desenvolve - os
// dois casos produzem um site que não consegue fazer login (ver lib/config.ts).
const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() ?? "";
if (process.env.VERCEL) {
  if (!apiUrl) {
    console.warn("[BioFrequência] NEXT_PUBLIC_API_URL não definida neste deploy: o login vai mostrar erro de configuração.");
  } else if (/localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|^http:\/\//.test(apiUrl)) {
    console.warn(`[BioFrequência] NEXT_PUBLIC_API_URL aponta para um endereço local ou sem HTTPS (${apiUrl}).`);
  }
}

// Arquivos que o prebuild (scripts/baixar-versoes.mjs) coloca em
// public/downloads/. Sempre com o tipo certo e como anexo, para o Android
// oferecer a instalação e o Windows salvar o .exe em vez de abrir. O nome
// não muda entre versões: o navegador revalida a cada download (ETag) e a
// CDN da Vercel guarda o arquivo até o próximo deploy.
const tiposDownload = [
  { extensao: "apk", tipo: "application/vnd.android.package-archive" },
  { extensao: "exe", tipo: "application/vnd.microsoft.portable-executable" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Os binários só são servidos como arquivos estáticos: não entram no
  // pacote das funções do servidor (a página lê só o versoes.json, no build).
  outputFileTracingExcludes: {
    "/*": ["public/downloads/*.apk", "public/downloads/*.exe"],
  },
  // Cabeçalhos básicos de segurança em todas as páginas: o painel mostra
  // dados de alunos e não deve ser embutido em outro site (clickjacking).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      ...tiposDownload.map(({ extensao, tipo }) => ({
        source: `/downloads/:arquivo([^/]+\\.${extensao})`,
        headers: [
          { key: "Content-Type", value: tipo },
          { key: "Content-Disposition", value: "attachment" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      })),
    ];
  },
};

export default nextConfig;
