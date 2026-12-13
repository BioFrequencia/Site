# BioFrequência — Site (painel web)

Painel web (Next.js/React, App Router, TypeScript) do sistema
BioFrequência (TCC). O sistema registra as **entradas atrasadas** e as
**saídas antecipadas** dos alunos (as faltas ficam na Sala do Futuro) e
avisa as famílias quando viram rotina. No site, a coordenação registra
na portaria, acompanha os alertas, cuida dos alunos e responsáveis,
configura a escola e tira relatórios. Para quem visita, sem login: a
página inicial (`/`), a demonstração (`/demo`), o contato (`/contato`) e
os downloads (`/downloads`).

Consome a `BioFrequenciaApi` (a mesma do app). A tela **Como funciona**
(`/como-funciona`) explica o sistema e cada página para quem usa.

## Dependências

- Node.js 22+ e npm.
- A API (`BioFrequenciaApi`) rodando e acessível — ver o README daquele
  repositório.

## Endereço da API (`NEXT_PUBLIC_API_URL`)

| Situação | Endereço usado |
|---|---|
| Deploy com `NEXT_PUBLIC_API_URL` (Vercel: Settings → Environment Variables, em Production e Preview) | Sempre esse. O que estiver salvo no navegador é ignorado. |
| Build de produção **sem** a variável | Nenhum: o login mostra "Endereço da API não configurado" (nunca cai em localhost). |
| `npm run dev` | O informado em "Endereço da API (desenvolvimento)" na tela de login, ou `http://localhost/BioFrequenciaApi/` (XAMPP). |

A variável é embutida no JavaScript durante o build: depois de mudá-la na
Vercel, faça um novo deploy. A API precisa liberar a origem do site em
`CORS_ORIGENS` (no Render). As variáveis dos arquivos da página de
downloads estão na seção [Downloads](#downloads-downloads).

A API gratuita do Render "dorme" sem uso; o login dispara um aquecimento
ao abrir e espera até 70 s antes de desistir.

## Rodando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`. Para rodar o build de produção na sua
máquina, defina a variável (ex.: `.env.local` com
`NEXT_PUBLIC_API_URL=http://localhost/BioFrequenciaApi/`).

## Build de produção

```bash
npm run build
npm start
```

## Testes/verificação

```bash
npm test           # endereço da API, sessão, fuso, avisos, planos, demonstração e contato (lib/*.test.ts)
npx tsc --noEmit   # checagem de tipos
npm run lint       # ESLint (eslint-config-next)
npm run build      # build de produção completo
```

Os quatro rodam no CI (`.github/workflows/site.yml`) em todo push. Os
horários vindos da API estão em UTC e são mostrados no fuso da escola
(`lib/format.ts`). Arquitetura geral: `docs/ARQUITETURA.md` no
repositório da API.

Numa rodada anterior, também foi rodado um
smoke test end-to-end de verdade com Playwright + Chromium, contra a API
PHP real (`php -S`) e um Postgres real com dados de teste: login,
dashboard (gauge com frequência real), alertas, listagem/filtro de
alunos, abertura de um aluno, geração de código de vínculo biométrico
(hoje substituído pela conta que o aluno cria no app),
notificações, check-ins, cadastro de acompanhamento (com busca de aluno
e gravação real), exportação de CSV em Relatórios, página pública de
downloads e logout — e também os fluxos de escrita: cadastro de aluno,
registro de falta, cadastro/vínculo de responsável, encerramento de
alerta e cadastro de nova coordenação. Cada gravação foi conferida
direto no banco depois (não só pela resposta da tela). Nenhum erro de
console/página apareceu em nenhum dos dois runs.

**O que não foi testado**: biometria facial pelo navegador (o site não
tem essa tela — biometria facial continua sendo só no desktop, via
webcam) e o fluxo completo do app do aluno gerando um check-in real que
depois aparece em `/checkins` (o endpoint `digital/checkinBiometrico.php`
em si foi testado à parte, mas não de ponta a ponta a partir do app
Expo neste ambiente).

## Páginas públicas: início, demonstração e contato

- **`/`** — a apresentação do BioFrequência para quem visita (o que faz,
  como funciona, para quem é, cuidados com os dados, links para a
  demonstração, os downloads e o contato). Quem já tem sessão continua
  indo direto para o painel (ou para a Administração). Sem preços nem
  planos.
- **`/demo`** — uma escola fictícia ("Escola Estadual Exemplo", alunos e
  responsáveis com nomes visivelmente inventados) guardada só na memória
  da aba (`lib/demo.ts`): painel, turmas, ficha do aluno, alertas e o
  registro de uma entrada atrasada ou saída antecipada, com a mensagem que
  a família receberia (mostrada, nunca enviada). Recarregar volta ao
  começo. O ESLint proíbe `app/demo/**`, `components/demo/**` e
  `lib/demo.ts` de importar `lib/api`, `lib/auth`, `lib/sessao` ou
  `lib/config` (`no-restricted-imports` em `eslint.config.mjs`).
- **Contato** (na página inicial e em `/contato`) — envia para
  `publico/contato.php` da API, sem token (`lib/contato.ts`, com as mesmas
  regras de validação da API). Tem um campo-armadilha `site` escondido de
  pessoas e leitores de tela, pede o consentimento (LGPD) e mostra o
  aviso de "muitas mensagens" (429). A equipe lê e marca como lido em
  Administração › Contatos.

## Downloads (`/downloads`)

Página pública (sem login). O APK do app de biometria, o APK do app dos
responsáveis (BioFrequência Família, plano Pro) e o `.exe` do software
desktop são servidos **pelo próprio site** (`/downloads/<arquivo>`):
nenhum botão leva a escola para o GitHub. Cada card mostra a versão
(`v2.1.0`) e a data da release de onde o arquivo veio.

**De qual release.** De cada repositório vale a **maior release `vX.Y.Z`
publicada** (pela versão, não pela data; rascunhos, pré-versões como
`v3.0.0-rc.1` e tags fora do padrão são ignorados). As releases são
criadas pelo workflow de cada app ao receber uma tag `v*`.

**Como os arquivos chegam ao site.** O `npm run build` roda antes o
`prebuild` (`scripts/baixar-versoes.mjs`) — por isso o Build Command da
Vercel deve continuar o padrão (`npm run build`), não `next build` direto.
O script:

1. apaga o que houver em `public/downloads/` (menos o `.gitkeep`);
2. baixa o APK do app de biometria (**BioFrequencia/App**), gravado como
   `biofrequencia.apk`: o asset `biofrequencia.apk` ou
   `biofrequencia-vX.Y.Z.apk` da última release `vX.Y.Z`. Enquanto o App
   não tiver nenhuma (ou se a API do GitHub não responder — o limite sem
   token é de 60 consultas por hora por IP), usa a antiga release fixa
   `app-mais-recente`, e o card fica **sem versão**;
3. baixa o `.exe` do desktop: de `DESKTOP_DOWNLOAD_URL`, se definida;
   senão, da última release `vX.Y.Z` de `DESKTOP_RELEASE_REPO` (prefere um
   instalador, "setup"/"instalador" no nome, se houver mais de um `.exe`);
4. baixa o APK do app Família (**BioFrequencia/FamilyApp**), gravado como
   `biofrequencia-familia.apk`, da última release `vX.Y.Z` (asset
   `biofrequencia-familia.apk` ou `biofrequencia-familia-vX.Y.Z.apk`). Sem
   nenhuma release ainda, o card mostra "Em breve";
5. grava `public/downloads/versoes.json`, lido pela página no build:

   ```json
   {
     "app": { "arquivo": "biofrequencia.apk", "tamanho": 62247452, "versao": "v2.1.0",
              "publicado_em": "2026-11-24T20:36:54Z", "sha256": "df9d80…" },
     "desktop": null,
     "familia": null,
     "gerado_em": "2026-11-29T16:20:26.062Z"
   }
   ```

**O build nunca falha por causa disso.** Sem rede, 404, repositório
privado sem token ou arquivo acima de **100 MB** (limite de arquivo
estático do plano Hobby da Vercel; 1 GB no Pro), o item fica `null`, sai
um `[downloads] AVISO: ...` no log do build e o card mostra "Em breve",
sem link. Os binários estão no `.gitignore` e nunca vão para o Git.

| Variável (Vercel: Settings → Environment Variables) | Para quê |
|---|---|
| `DESKTOP_DOWNLOAD_URL` | Opcional. Endereço direto (`https://`) do `.exe` do desktop; tem prioridade sobre as Releases. Sem HTTPS o item fica `null`. O token **não** é enviado para ele. |
| `DESKTOP_RELEASE_REPO` | Opcional. Repositório `dono/nome` com as Releases do desktop. Padrão: `BioFrequencia/SoftwareDesktop`. |
| `GITHUB_TOKEN_DOWNLOADS` | Necessário enquanto o SoftwareDesktop e o FamilyApp forem **privados**. Token só de leitura (fine-grained, *Contents: Read-only* nos repositórios SoftwareDesktop, FamilyApp e App). Também evita o limite de consultas da API. |

O `GITHUB_TOKEN_DOWNLOADS` precisa ser criado e cadastrado **na Vercel
pelo dono do repositório** (Production e Preview, marcado como
*Sensitive*). Ele só é usado durante o build, só vai para `api.github.com`
e nunca aparece no site, no `versoes.json` nem no log. Depois de mudar
qualquer uma dessas variáveis, faça um novo deploy: os arquivos só são
atualizados no build.

Os arquivos saem com `Content-Type` do APK/`.exe`, `Content-Disposition:
attachment` e `Cache-Control: public, max-age=0, must-revalidate`
(`next.config.ts`): o nome não muda entre versões, então o navegador
confere a cada download, e a CDN da Vercel guarda o arquivo até o próximo
deploy. Cada download conta na transferência de dados do plano da Vercel
(o APK tem cerca de 60 MB).

Para testar localmente, `npm run build` (ou só
`node scripts/baixar-versoes.mjs`) preenche `public/downloads/`; sem ele,
`npm run dev` mostra os três cards como "Em breve".

Para quem está logado, a barra mostra "Voltar ao painel" (a página é
aberta também pelo menu do painel).

## Gráficos e animações

Os gráficos do dashboard usam [Recharts](https://recharts.org) no estilo
dos exemplos do shadcn/ui ("Area Chart" e "Radial Chart - Shape"), sem
Tailwind: as cores vêm dos tokens `--grafico-*` de `app/globals.css`, que
mudam no tema escuro. O par de cores das séries passou no validador de
paleta (separação para daltonismo, luminosidade e contraste) nos dois
temas. Cada gráfico tem dica ao passar o mouse, legenda e a tabela com
os números ("Ver os números"). As áreas têm degradê e entram desenhando,
o mês atual tem um ponto que pulsa, passar o mouse (ou clicar) numa
legenda destaca a série, e o número no meio do anel conta junto com ele.

As telas entram em cascata e deslizam ao trocar de página
(`app/(painel)/template.tsx`), os números contam até o valor, as barras
das turmas crescem uma depois da outra e os contadores do menu pulsam
quando mudam. Carregando: o símbolo da marca anima (`Carregando`), as
listas mostram o formato do que vem (`Esqueleto`), uma barra fina corre
no topo enquanto a API responde (`BarraProgresso` + `lib/carregamento.ts`)
e os botões mostram um giro enquanto salvam (`aria-busy`). Com "reduzir
movimento" ligado no sistema, nada anima (CSS e `lib/movimento.ts`).

## Estrutura

```
app/
  layout.tsx, globals.css      shell raiz (fontes, tema, AuthProvider, ToastProvider)
  favicon.ico, icon.svg,       ícones da aba e da tela inicial do celular (logo:
  apple-icon.png                moldura de reconhecimento com o check)
  page.tsx                     página inicial pública (quem tem sessão vai para o painel)
  demo/                        demonstração com a escola fictícia (só na memória)
  contato/                     formulário de contato (o mesmo da página inicial)
  login/, cadastro/            telas públicas de autenticação (com o olhinho da senha)
  confirmar-email/             o link que chega por e-mail (cadastro e troca de e-mail)
  downloads/                   página pública de downloads
  (painel)/layout.tsx          guarda de autenticação + Sidebar (telas internas)
  (painel)/dashboard/          pontualidade do mês (anel), entradas e saídas por mês,
                                pontualidade por turma e quem precisa de atenção
  (painel)/registros/          Entradas e saídas: registrar na portaria e ver o dia
  (painel)/alertas/            alunos acima ou perto do limite da escola
  (painel)/turmas/             turmas (com horário) e alunos, com a situação de cada um
  (painel)/turmas/[id]/        ficha do aluno: indicador, entradas e saídas, biometria,
                                responsáveis, acompanhamento
  (painel)/responsaveis/       todos os responsáveis e quem ainda não tem nenhum
  (painel)/escola/             dados do catálogo, horários, calendário, regras de aviso,
                                envio automático, equipe e plano (só a gestão altera e paga)
  (painel)/admin/              equipe do sistema: contas, escolas, assinaturas, chamados e contatos
  (painel)/como-funciona/      o guia do sistema e de cada página
  (painel)/acompanhamento/     timeline global de contatos com responsáveis
  (painel)/relatorios/         exportação de CSV (5 relatórios, mesmos do desktop)
  (painel)/notificacoes/       avisos às famílias: enviados, na fila e com erro
  (painel)/ocorrencias/,       telas do celular do aluno (fluxo anterior), fora do menu
  (painel)/checkins/
  (painel)/conta/              Minha conta: perfil, senha, preferências (tema e
                                sons) e dispositivos conectados
  (painel)/suporte/            perguntas frequentes e chamados para a equipe
components/                    Sidebar, Topbar, Modal, Toast, Icon, Logo,
                               AlternarTema (botão claro/escuro no topo das telas),
                               Preferencias (preferências da conta no site todo),
                               Graficos (área e radial), NumeroAnimado,
                               ModalRegistro (entrada atrasada / saída antecipada),
                               ModalResponsavel (CPF, depois vincular ou cadastrar),
                               NavPublica/RodapePublico (páginas públicas),
                               FormularioContato; demo/ (telas da demonstração)
lib/
  tema.ts                      tema claro/escuro: escolha guardada no navegador ou,
                                sem escolha, o do sistema; script do <head> que
                                aplica antes da pintura (testado em tema.test.ts)
  preferencias.ts              preferências da conta (tema e sons) <-> formato da API
  sons.ts                      sons do site (Web Audio): confirmação, notificação e erro
  contadores.ts                quando as filas do menu crescem (som de notificação)
  graficos.ts                  rodapé do gráfico (média por dia de aula) e barras das turmas
  avisos.ts                    o que os avisos aos responsáveis fizeram depois de um registro
  movimento.ts                 "reduzir movimento" do sistema e a contagem animada
  config.ts                    endereço da API (testado em config.test.ts)
  plano.ts                     planos da escola: para onde vai quem entra com a escola
                                bloqueada, o aviso do topo (teste, pagamento, atraso),
                                preços e o ajuste da equipe (testado em plano.test.ts)
  demo.ts                      escola fictícia da demonstração e as regras dos alertas
                                (testado em demo.test.ts)
  contato.ts                   formulário de contato: validação e envio sem token
                                (testado em contato.test.ts)
  downloads.ts                 arquivos da página de downloads: versoes.json, tamanho,
                                escolha do asset da release (testado em downloads.test.ts)
  anoLetivo.ts                 fim do ano: destinos na ordem das séries (a mesma regra da API:
                                quem passou vai para a série seguinte, quem repetiu fica na
                                mesma série, só conclui a última), resumo e pedido
                                (testado em anoLetivo.test.ts)
  api.ts                       cliente HTTP (mesmo contrato do clsApiService.cs)
  auth.tsx                     AuthContext (sessão em localStorage, confere o "exp")
  sessao.ts                    leitura da validade do token
  types.ts                     tipos espelhando as respostas da API
  format.ts                    datas no fuso da escola, CPF/telefone, badges, CSV
public/sons/                   daylight, bloom e shrug (React Bits, licença MIT)
public/downloads/              APK e .exe baixados no build (fora do Git)
scripts/baixar-versoes.mjs     o "prebuild" que preenche public/downloads/
```

### Plano da escola e bloqueio

A escola tem um plano (Básico ou Pro, ver `docs/COBRANCA.md` na API). Os
preços aparecem só dentro do painel (Escola › Plano), nunca nas páginas
públicas. Depois do login, o painel lê o plano em `conta/perfil.php`
antes de abrir qualquer tela (`lib/auth.tsx`):

- escola **bloqueada** (cobrança ligada, sem plano pago): a gestão vai
  direto para Escola › Plano, para assinar e pagar; o resto da equipe vê
  a tela de bloqueio (com Sair, Minha conta e Suporte);
- qualquer chamada que receba o 403 `assinatura_necessaria` cai no mesmo
  fluxo (`lib/api.ts`), em vez de virar erro na tela;
- liberada: aviso no topo durante o teste, com a primeira mensalidade em
  aberto, com a mensalidade em atraso (na carência) e depois de cancelar.

Quem decide é a API; o site só leva a pessoa para o lugar certo.

### Sons e preferências

Todo aviso de sucesso toca o **daylight** (ex.: presença registrada) e todo
aviso de erro, o **shrug** (ex.: entrada atrasada fora do horário da turma),
pelo `components/Toast.tsx`. Quando uma fila do menu cresce (alerta,
notificação, check-in ou ocorrência nova), toca o **bloom**. Os sons só
tocam depois de a pessoa interagir com a página (regra dos navegadores)
e respeitam Minha conta > Preferências: ligar/desligar, volume e quais
tocam. As preferências ficam na conta (migração 007 da API), com uma
cópia no navegador para aplicar ao abrir.

"Lembrar de mim", no login, deixa a sessão valer 30 dias. Cada login
aparece em Minha conta > Dispositivos conectados, de onde pode ser
desconectado; sair também encerra a sessão na API.

## Segurança

- Sessão fica em `localStorage` (token JWT + dados básicos da
  coordenação) — mesmo modelo de token Bearer do desktop/app, sem
  cookies, então não há CSRF clássico. A API libera só as origens de
  `CORS_ORIGENS` (ver `helpers/cors.php` na API).
- Toda tela sob `(painel)` verifica autenticação em
  `(painel)/layout.tsx` e redireciona para `/login` se não houver
  sessão; `/login` e `/cadastro` fazem o inverso. Token vencido (lido do
  "exp") é descartado ao abrir o site e ao voltar para a aba.
- O cadastro é aberto, mas ninguém entra sem confirmar o e-mail (link de
  uso único que chega por e-mail e abre `/confirmar-email`, que tira o
  código da barra de endereço e não o repassa a outros sites) e sem a
  aprovação da gestão da escola ou, numa escola que ainda não usa o
  sistema, da equipe do sistema (`/admin`).
- Cabeçalhos `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e
  `Permissions-Policy` em todas as páginas (`next.config.ts`).
