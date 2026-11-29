// Baixa o APK e o instalador do desktop para public/downloads/ antes do
// build ("prebuild" no package.json), para a página /downloads servir os
// arquivos pelo próprio site em vez de mandar a escola para o GitHub.
// Descreve o que conseguiu em public/downloads/versoes.json.
//
// NUNCA reprova o build: sem rede, 404, repositório privado sem token ou
// arquivo grande demais para a Vercel, o item fica null no versoes.json,
// sai um aviso no log e a página mostra "Em breve" para ele.
//
// Variáveis (todas opcionais; ver README, seção Downloads):
//   DESKTOP_DOWNLOAD_URL    endereço direto do .exe do desktop (tem prioridade)
//   DESKTOP_RELEASE_REPO    repositório com as Releases do desktop (padrão BioFrequencia/SoftwareDesktop)
//   GITHUB_TOKEN_DOWNLOADS  token de leitura para repositório privado; só é enviado para api.github.com

import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = path.join(RAIZ, "public", "downloads");
const ARQUIVO_VERSOES = path.join(PASTA, "versoes.json");

const REPO_APP = "BioFrequencia/App";
const TAG_APP = "app-mais-recente";
const REPO_DESKTOP_PADRAO = "BioFrequencia/SoftwareDesktop";
const NOME_DESKTOP_PADRAO = "BioFrequencia.exe";
const TEMPO_LIMITE_MS = 5 * 60 * 1000;
const AGENTE = "bio-frequencia-site-build";

function informar(mensagem) {
  console.log(`[downloads] ${mensagem}`);
}

function avisar(mensagem) {
  console.warn(`[downloads] AVISO: ${mensagem}`);
}

/** Endereço sem query/fragmento, para o log: uma URL assinada não pode vazar. */
function paraLog(url) {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return "(endereço inválido)";
  }
}

function lerVariavel(nome) {
  const valor = (process.env[nome] ?? "").trim();
  return valor || null;
}

class ErroDownload extends Error {}

function textoLimite(h) {
  return `${h.LIMITE_ARQUIVO_BYTES / 1_000_000} MB por arquivo da Vercel`;
}

function cabecalhosApi(token, accept = "application/vnd.github+json") {
  const cabecalhos = { Accept: accept, "User-Agent": AGENTE, "X-GitHub-Api-Version": "2022-11-28" };
  if (token) cabecalhos.Authorization = `Bearer ${token}`;
  return cabecalhos;
}

async function buscarRelease(caminho, token) {
  const resposta = await fetch(`https://api.github.com/repos/${caminho}`, {
    headers: cabecalhosApi(token),
    signal: AbortSignal.timeout(30_000),
  });
  if (!resposta.ok) {
    const restantes = resposta.headers.get("x-ratelimit-remaining");
    const motivo =
      resposta.status === 404
        ? token
          ? "não encontrada (o token não tem acesso ao repositório, ou não há release)"
          : "não encontrada (repositório privado sem GITHUB_TOKEN_DOWNLOADS, ou não há release)"
        : resposta.status === 403 && restantes === "0"
          ? "limite de consultas da API do GitHub esgotado"
          : resposta.status === 401
            ? "token recusado pelo GitHub"
            : `HTTP ${resposta.status}`;
    throw new ErroDownload(`release ${caminho}: ${motivo}`);
  }
  return resposta.json();
}

/** Como baixar um asset: pela API (com token, serve para repositório privado) ou pelo link público. */
function origemDoAsset(asset, token) {
  return token
    ? { url: asset.url, cabecalhos: cabecalhosApi(token, "application/octet-stream") }
    : { url: asset.browser_download_url, cabecalhos: { "User-Agent": AGENTE } };
}

/**
 * Baixa para public/downloads/<nome>, calculando o SHA-256 no caminho e
 * parando assim que passar do limite de tamanho.
 */
async function baixarArquivo(url, nome, cabecalhos, h) {
  const resposta = await fetch(url, { headers: cabecalhos, redirect: "follow", signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
  if (!resposta.ok || !resposta.body) throw new ErroDownload(`${paraLog(url)} respondeu HTTP ${resposta.status}`);
  // Um redirecionamento para HTTP traria o arquivo sem proteção no caminho.
  if (resposta.url && !h.enderecoDownloadPermitido(resposta.url)) {
    await resposta.body.cancel();
    throw new ErroDownload(`${paraLog(url)} redirecionou para um endereço sem HTTPS`);
  }

  const anunciado = Number(resposta.headers.get("content-length"));
  if (anunciado > 0 && h.excedeLimite(anunciado)) {
    await resposta.body.cancel();
    throw new ErroDownload(`${nome} tem ${h.formatarTamanho(anunciado)}, acima do limite de ${textoLimite(h)}`);
  }

  const parcial = path.join(PASTA, `${nome}.parcial`);
  const hash = createHash("sha256");
  let tamanho = 0;
  const contador = new Transform({
    transform(pedaco, _codificacao, pronto) {
      tamanho += pedaco.length;
      if (h.excedeLimite(tamanho)) {
        pronto(new ErroDownload(`${nome} passou do limite de ${textoLimite(h)}`));
        return;
      }
      hash.update(pedaco);
      pronto(null, pedaco);
    },
  });

  try {
    await pipeline(Readable.fromWeb(resposta.body), contador, createWriteStream(parcial));
    if (anunciado > 0 && tamanho !== anunciado) {
      throw new ErroDownload(`${nome} veio incompleto (${tamanho} de ${anunciado} bytes)`);
    }
    await rename(parcial, path.join(PASTA, nome));
  } catch (erro) {
    await rm(parcial, { force: true });
    throw erro;
  }

  const modificado = resposta.headers.get("last-modified");
  const dataModificacao = modificado ? new Date(modificado) : null;
  return {
    tamanho,
    sha256: hash.digest("hex"),
    modificadoEm: dataModificacao && !Number.isNaN(dataModificacao.getTime()) ? dataModificacao.toISOString() : null,
  };
}

async function baixarApp(h, token) {
  // A API só traz a versão e a data; o arquivo em si tem endereço fixo
  // público. Se a API falhar (o limite de 60 consultas por hora sem token
  // é dividido com outros builds na mesma máquina), baixa direto.
  let release = null;
  try {
    release = await buscarRelease(`${REPO_APP}/releases/tags/${TAG_APP}`, token);
  } catch (erro) {
    avisar(`${erro.message}; baixando o APK pelo endereço fixo da release, sem a versão.`);
  }

  const asset = release ? h.escolherAssetApk(release) : null;
  if (release && !asset) throw new ErroDownload(`a release ${TAG_APP} de ${REPO_APP} não tem nenhum .apk`);
  if (asset && h.excedeLimite(asset.size)) {
    throw new ErroDownload(`${asset.name} tem ${h.formatarTamanho(asset.size)}, acima do limite de ${textoLimite(h)}`);
  }

  const origem = asset
    ? origemDoAsset(asset, token)
    : { url: `https://github.com/${REPO_APP}/releases/download/${TAG_APP}/${h.NOME_APK}`, cabecalhos: { "User-Agent": AGENTE } };
  const baixado = await baixarArquivo(origem.url, h.NOME_APK, origem.cabecalhos, h);
  return {
    arquivo: h.NOME_APK,
    tamanho: baixado.tamanho,
    versao: release ? h.versaoDaRelease(release) : null,
    publicado_em: asset?.updated_at ?? release?.published_at ?? baixado.modificadoEm,
    sha256: baixado.sha256,
  };
}

async function baixarDesktop(h, token) {
  const urlDireta = lerVariavel("DESKTOP_DOWNLOAD_URL");
  if (urlDireta) {
    // Endereço de terceiros: o token do GitHub nunca vai junto.
    if (!h.enderecoDownloadPermitido(urlDireta)) {
      throw new ErroDownload("DESKTOP_DOWNLOAD_URL precisa ser um endereço https://");
    }
    const doEndereco = h.nomeArquivoDaUrl(urlDireta);
    const nome = doEndereco && doEndereco.toLowerCase().endsWith(".exe") ? doEndereco : NOME_DESKTOP_PADRAO;
    const baixado = await baixarArquivo(urlDireta, nome, { "User-Agent": AGENTE }, h);
    return { arquivo: nome, tamanho: baixado.tamanho, versao: null, publicado_em: baixado.modificadoEm, sha256: baixado.sha256 };
  }

  const repositorio = lerVariavel("DESKTOP_RELEASE_REPO") ?? REPO_DESKTOP_PADRAO;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repositorio)) throw new ErroDownload(`DESKTOP_RELEASE_REPO inválido: use "dono/repositorio"`);

  const release = await buscarRelease(`${repositorio}/releases/latest`, token);
  const asset = h.escolherAssetDesktop(release);
  if (!asset) throw new ErroDownload(`a última release de ${repositorio} (${release.tag_name}) não tem nenhum .exe`);
  if (h.excedeLimite(asset.size)) {
    throw new ErroDownload(`${asset.name} tem ${h.formatarTamanho(asset.size)}, acima do limite de ${textoLimite(h)}`);
  }
  const nome = h.nomeArquivoSeguro(asset.name) ?? NOME_DESKTOP_PADRAO;
  const origem = origemDoAsset(asset, token);
  const baixado = await baixarArquivo(origem.url, nome, origem.cabecalhos, h);
  return {
    arquivo: nome,
    tamanho: baixado.tamanho,
    versao: h.versaoDaRelease(release),
    publicado_em: release.published_at ?? asset.updated_at ?? baixado.modificadoEm,
    sha256: baixado.sha256,
  };
}

async function tentar(rotulo, tarefa) {
  try {
    const item = await tarefa();
    informar(`${rotulo}: ${item.arquivo} (${item.tamanho} bytes${item.versao ? `, ${item.versao}` : ""}) baixado.`);
    return item;
  } catch (erro) {
    const detalhe = erro?.cause?.code ?? erro?.cause?.errors?.[0]?.code ?? erro?.cause?.message;
    const causa = detalhe ? ` [${detalhe}]` : "";
    const mensagem = erro instanceof ErroDownload ? erro.message : `${erro?.name ?? "Erro"}: ${erro?.message ?? erro}${causa}`;
    avisar(`${rotulo} não foi baixado (${mensagem}). A página de downloads vai mostrar "Em breve" para ele.`);
    return null;
  }
}

/** Tira os binários de um build anterior: só fica o que este build baixou. */
async function limparPasta() {
  await mkdir(PASTA, { recursive: true });
  for (const nome of await readdir(PASTA)) {
    if (nome !== ".gitkeep") await rm(path.join(PASTA, nome), { force: true, recursive: true });
  }
}

async function gravarVersoes(versoes) {
  await writeFile(ARQUIVO_VERSOES, `${JSON.stringify(versoes, null, 2)}\n`, "utf8");
}

async function principal() {
  await limparPasta();
  // Importado aqui (e não no topo) para um Node sem suporte a TypeScript
  // cair no catch abaixo em vez de reprovar o build.
  const h = await import(new URL("../lib/downloads.ts", import.meta.url).href);
  const token = lerVariavel("GITHUB_TOKEN_DOWNLOADS");

  const app = await tentar("APK do app", () => baixarApp(h, token));
  const desktop = await tentar("Software desktop", () => baixarDesktop(h, token));
  await gravarVersoes({ app, desktop, gerado_em: new Date().toISOString() });
  informar(`versoes.json gravado (app: ${app ? "ok" : "null"}, desktop: ${desktop ? "ok" : "null"}).`);
}

try {
  await principal();
} catch (erro) {
  avisar(`falha inesperada (${erro?.message ?? erro}); os downloads ficam como "Em breve".`);
  try {
    await mkdir(PASTA, { recursive: true });
    await gravarVersoes({ app: null, desktop: null, gerado_em: new Date().toISOString() });
  } catch {
    // Sem o versoes.json a página também mostra "Em breve".
  }
}
process.exitCode = 0;
