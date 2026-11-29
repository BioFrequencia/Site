// Arquivos da página de downloads, servidos pelo próprio site.
//
// O dono do sistema não quer que o botão de baixar leve a escola para o
// GitHub. Por isso o build (script "prebuild": scripts/baixar-versoes.mjs)
// baixa o APK e o instalador do desktop para public/downloads/ e descreve
// o que conseguiu em public/downloads/versoes.json; a página lê esse
// arquivo no build e só mostra o link do que realmente foi baixado.
//
// Funções puras, sem fs/rede, usadas pelo script e pela página e testadas
// com node --test (lib/downloads.test.ts). O script importa este arquivo
// direto pelo Node, por isso nada aqui usa o atalho "@/".

/** Um arquivo baixado no build, como fica no versoes.json. */
export type ItemDownload = {
  /** Nome do arquivo em public/downloads/ (servido em /downloads/<arquivo>). */
  arquivo: string;
  /** Tamanho em bytes. */
  tamanho: number;
  versao: string | null;
  /** Data ISO de publicação da versão, quando a origem informa. */
  publicado_em: string | null;
  /** SHA-256 do arquivo, em hexadecimal minúsculo. */
  sha256: string;
};

export type VersoesDownloads = {
  app: ItemDownload | null;
  desktop: ItemDownload | null;
  gerado_em: string | null;
};

/** O pedaço da resposta da API de releases do GitHub que interessa aqui. */
export type AssetRelease = {
  name: string;
  size: number;
  url: string;
  browser_download_url: string;
  updated_at?: string | null;
};

export type ReleaseGitHub = {
  tag_name: string;
  name?: string | null;
  body?: string | null;
  published_at?: string | null;
  assets: AssetRelease[];
};

/**
 * Maior arquivo que o build coloca em public/. A Vercel documenta 100 MB
 * para arquivos estáticos no plano Hobby (1 GB no Pro); acima disso o
 * deploy pode falhar, e o build nunca pode falhar por causa dos downloads.
 * Usa a conta decimal (100.000.000 bytes), a mais conservadora.
 */
export const LIMITE_ARQUIVO_BYTES = 100 * 1000 * 1000;

export const NOME_APK = "biofrequencia.apk";

export const VERSOES_VAZIAS: VersoesDownloads = { app: null, desktop: null, gerado_em: null };

export function excedeLimite(tamanho: number, limite: number = LIMITE_ARQUIVO_BYTES): boolean {
  return !Number.isFinite(tamanho) || tamanho > limite;
}

/** "59,4 MB", "820 KB": unidades de 1024, como o Windows e o Android mostram. */
export function formatarTamanho(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "-";
  const unidades = ["bytes", "KB", "MB", "GB"];
  let valor = bytes;
  let indice = 0;
  while (valor >= 1024 && indice < unidades.length - 1) {
    valor /= 1024;
    indice++;
  }
  if (indice === 0) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  const casas = valor >= 100 ? 0 : 1;
  return `${valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })} ${unidades[indice]}`;
}

function extensao(nome: string): string {
  const ponto = nome.lastIndexOf(".");
  return ponto < 0 ? "" : nome.slice(ponto + 1).toLowerCase();
}

/** O APK da release: o de nome fixo que o workflow do App publica, ou o primeiro .apk. */
export function escolherAssetApk(release: ReleaseGitHub, nome: string = NOME_APK): AssetRelease | null {
  const apks = release.assets.filter((a) => extensao(a.name) === "apk");
  return apks.find((a) => a.name.toLowerCase() === nome.toLowerCase()) ?? apks[0] ?? null;
}

/** Pelo nome, se o .exe é um instalador ("setup"/"instalador") e não o programa em si. */
export function ehInstalador(nome: string): boolean {
  return /setup|instal/i.test(nome);
}

/** O .exe da release do desktop, preferindo um instalador quando houver mais de um. */
export function escolherAssetDesktop(release: ReleaseGitHub): AssetRelease | null {
  const exes = release.assets.filter((a) => extensao(a.name) === "exe");
  return exes.find((a) => ehInstalador(a.name)) ?? exes[0] ?? null;
}

/**
 * Versão mostrada na página: a tag quando é um número de versão (v1.2.0);
 * senão o "versionCode N" que o workflow do App escreve na descrição da
 * release fixa "app-mais-recente".
 */
export function versaoDaRelease(release: Pick<ReleaseGitHub, "tag_name" | "body">): string | null {
  const tag = (release.tag_name ?? "").trim();
  if (/^v?\d+(\.\d+)+([-+.][0-9A-Za-z.-]+)?$/.test(tag)) return tag;
  const build = /versionCode\s+(\d+)/i.exec(release.body ?? "");
  return build ? `build ${build[1]}` : null;
}

/**
 * Nome com que o arquivo é gravado e servido: só letras, números, ponto,
 * hífen e sublinhado, sem começar por ponto, extensão em minúsculas.
 */
export function nomeArquivoSeguro(nome: string): string | null {
  const base = nome.split(/[\\/]/).pop() ?? "";
  const limpo = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[.-]+/, "")
    .slice(-120);
  const ext = extensao(limpo);
  if (!ext) return null;
  return `${limpo.slice(0, limpo.length - ext.length)}${ext}`;
}

/**
 * Só baixa por HTTPS: o .exe vai para os computadores das escolas, e por
 * HTTP qualquer um no caminho poderia trocar o arquivo. HTTP só na própria
 * máquina, para testar o script.
 */
export function enderecoDownloadPermitido(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

/** Nome do arquivo no fim de uma URL (sem query), já seguro, ou null. */
export function nomeArquivoDaUrl(url: string): string | null {
  try {
    const caminho = new URL(url).pathname;
    return nomeArquivoSeguro(decodeURIComponent(caminho.split("/").pop() ?? ""));
  } catch {
    return null;
  }
}

function lerItem(valor: unknown, extensaoEsperada: string): ItemDownload | null {
  if (!valor || typeof valor !== "object") return null;
  const v = valor as Record<string, unknown>;
  if (typeof v.arquivo !== "string" || nomeArquivoSeguro(v.arquivo) !== v.arquivo) return null;
  if (extensao(v.arquivo) !== extensaoEsperada) return null;
  if (typeof v.tamanho !== "number" || !Number.isFinite(v.tamanho) || v.tamanho <= 0) return null;
  if (typeof v.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(v.sha256)) return null;
  return {
    arquivo: v.arquivo,
    tamanho: v.tamanho,
    versao: typeof v.versao === "string" && v.versao.trim() ? v.versao.trim() : null,
    publicado_em: typeof v.publicado_em === "string" && v.publicado_em ? v.publicado_em : null,
    sha256: v.sha256,
  };
}

/**
 * Lê o versoes.json (já convertido de JSON). Qualquer item incompleto ou
 * estranho vira null: a página diz "Em breve" em vez de um link quebrado.
 */
export function lerVersoes(dados: unknown): VersoesDownloads {
  if (!dados || typeof dados !== "object") return VERSOES_VAZIAS;
  const d = dados as Record<string, unknown>;
  return {
    app: lerItem(d.app, "apk"),
    desktop: lerItem(d.desktop, "exe"),
    gerado_em: typeof d.gerado_em === "string" ? d.gerado_em : null,
  };
}

/** Endereço do arquivo no próprio site. */
export function urlDoDownload(item: Pick<ItemDownload, "arquivo">): string {
  return `/downloads/${encodeURIComponent(item.arquivo)}`;
}
