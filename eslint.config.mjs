import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Esta regra reprova o padrão "buscar dados no useEffect ao montar"
      // e "resetar campos do formulário quando um modal abre" - é
      // exatamente como toda tela deste site carrega dados da API (sem
      // uma lib de data-fetching como SWR/React Query, fora de escopo
      // aqui) e como os modais são reabertos com o formulário limpo.
      // Não há bug nesses efeitos; é só um estilo mais novo que a regra
      // (ainda recente no eslint-config-next) força.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    // A demonstração pública (/demo) só usa dados fictícios na memória:
    // nada dela pode chegar à API, à sessão ou ao endereço do servidor, nem
    // por engano. Quem precisar de algo desses módulos aqui está no lugar
    // errado.
    files: ["app/demo/**", "components/demo/**", "lib/demo.ts", "lib/demo.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/api",
                "@/lib/api.*",
                "@/lib/auth",
                "@/lib/auth.*",
                "@/lib/sessao",
                "@/lib/sessao.*",
                "@/lib/config",
                "@/lib/config.*",
                "**/lib/api",
                "**/lib/api.*",
                "**/lib/auth",
                "**/lib/auth.*",
                "**/lib/sessao",
                "**/lib/sessao.*",
                "**/lib/config",
                "**/lib/config.*",
                "./api",
                "./api.*",
                "./auth",
                "./auth.*",
                "./sessao",
                "./sessao.*",
                "./config",
                "./config.*",
              ],
              message: "A demonstração usa só dados fictícios: não importe a API, a sessão nem a configuração do servidor.",
            },
          ],
        },
      ],
      // no-restricted-imports não olha import() nem require(): sem esta
      // regra, um import("@/lib/api") passaria pelo lint.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "A demonstração não usa import dinâmico: ele escaparia da proibição de importar a API, a sessão ou a configuração.",
        },
        {
          selector: "CallExpression[callee.name='require']",
          message: "A demonstração não usa require(): ele escaparia da proibição de importar a API, a sessão ou a configuração.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
