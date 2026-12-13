import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_ARQUIVO_BYTES,
  NOME_APK,
  NOME_APK_FAMILIA,
  compararVersoes,
  ehInstalador,
  enderecoDownloadPermitido,
  escolherAssetApk,
  escolherAssetDesktop,
  excedeLimite,
  formatarTamanho,
  lerVersoes,
  nomeArquivoDaUrl,
  nomeArquivoSeguro,
  ultimaReleaseSemver,
  urlDoDownload,
  versaoDaRelease,
  versaoSemver,
  type AssetRelease,
  type ReleaseGitHub,
} from "./downloads.ts";

function asset(name: string, size = 1000): AssetRelease {
  return {
    name,
    size,
    url: `https://api.github.com/repos/x/y/releases/assets/${name.length}`,
    browser_download_url: `https://github.com/x/y/releases/download/t/${name}`,
  };
}

function release(assets: AssetRelease[], tag_name = "v1.0.0", body: string | null = null): ReleaseGitHub {
  return { tag_name, body, assets };
}

const SHA = "a".repeat(64);

test("tamanho em KB/MB com vírgula, como o celular e o Windows mostram", () => {
  assert.equal(formatarTamanho(62247452), "59,4 MB");
  assert.equal(formatarTamanho(1024), "1,0 KB");
  assert.equal(formatarTamanho(512), "512 bytes");
  assert.equal(formatarTamanho(1), "1 byte");
  assert.equal(formatarTamanho(150 * 1024 * 1024), "150 MB");
  assert.equal(formatarTamanho(-1), "-");
  assert.equal(formatarTamanho(Number.NaN), "-");
});

test("arquivo acima do limite da Vercel é pulado (null), nunca reprova o build", () => {
  assert.equal(LIMITE_ARQUIVO_BYTES, 100_000_000);
  assert.equal(excedeLimite(62247452), false);
  assert.equal(excedeLimite(LIMITE_ARQUIVO_BYTES), false);
  assert.equal(excedeLimite(LIMITE_ARQUIVO_BYTES + 1), true);
  assert.equal(excedeLimite(Number.NaN), true);
  assert.equal(excedeLimite(11, 10), true);
});

test("APK: o de nome fixo, o mesmo nome com a versão, ou o primeiro .apk", () => {
  const fixo = asset(NOME_APK);
  assert.equal(escolherAssetApk(release([asset("outro.apk"), fixo, asset("notas.txt")])), fixo);
  const comVersao = asset("biofrequencia-v2.1.0.apk");
  assert.equal(escolherAssetApk(release([asset("outro.apk"), comVersao], "v2.1.0")), comVersao);
  const familia = asset("BioFrequencia-Familia-v1.0.0.apk");
  assert.equal(escolherAssetApk(release([asset("outro.apk"), familia], "v1.0.0"), NOME_APK_FAMILIA), familia);
  assert.equal(escolherAssetApk(release([asset(NOME_APK_FAMILIA)], "v1.0.0"), NOME_APK_FAMILIA)?.name, NOME_APK_FAMILIA);
  assert.equal(escolherAssetApk(release([asset("notas.txt"), asset("App-Release.APK")]))?.name, "App-Release.APK");
  assert.equal(escolherAssetApk(release([asset("notas.txt")])), null);
  assert.equal(escolherAssetApk(release([])), null);
});

test("desktop: prefere o instalador quando a release tem mais de um .exe", () => {
  assert.equal(escolherAssetDesktop(release([asset("BioFrequencia.exe"), asset("BioFrequencia-Setup-1.2.0.exe")]))?.name, "BioFrequencia-Setup-1.2.0.exe");
  assert.equal(escolherAssetDesktop(release([asset("codigo.zip"), asset("BioFrequencia.exe")]))?.name, "BioFrequencia.exe");
  assert.equal(escolherAssetDesktop(release([asset("instalador.msi")])), null);
});

test("instalador ou programa avulso, pelo nome do .exe (muda o texto do card)", () => {
  assert.equal(ehInstalador("BioFrequencia-Setup-1.2.0.exe"), true);
  assert.equal(ehInstalador("Instalador-BioFrequencia.exe"), true);
  assert.equal(ehInstalador("BioFrequencia.exe"), false);
});

test("versão: só tags vX.Y.Z, sempre mostradas como \"v2.1.0\"", () => {
  assert.equal(versaoSemver("v1.2.0"), "v1.2.0");
  assert.equal(versaoSemver("2.0.1"), "v2.0.1");
  assert.equal(versaoSemver(" v02.10.3 "), "v2.10.3");
  assert.equal(versaoSemver("2.0.1-beta.1"), null);
  assert.equal(versaoSemver("v2.1"), null);
  assert.equal(versaoSemver("app-mais-recente"), null);
  assert.equal(versaoSemver(null), null);
  assert.equal(versaoDaRelease({ tag_name: "v2.3.0" }), "v2.3.0");
  // A release antiga do App, de nome fixo, aparece sem versão.
  assert.equal(versaoDaRelease({ tag_name: "app-mais-recente" }), null);
});

test("versões comparadas pelos números, não como texto", () => {
  assert.ok(compararVersoes("v2.10.0", "v2.9.1") > 0);
  assert.ok(compararVersoes("v1.0.0", "v1.0.1") < 0);
  assert.equal(compararVersoes("v3.2.1", "v3.2.1"), 0);
});

test("release usada: a maior vX.Y.Z publicada, sem rascunho, pré-versão ou a release fixa", () => {
  const lista: ReleaseGitHub[] = [
    { ...release([], "app-mais-recente"), published_at: "2026-12-10T00:00:00Z" },
    { ...release([], "v2.0.4"), published_at: "2026-12-09T00:00:00Z" },
    release([], "v2.10.0"),
    release([], "v2.9.0"),
    { ...release([], "v3.0.0"), draft: true },
    { ...release([], "v3.0.0"), prerelease: true },
    release([], "v3.0.0-rc.1"),
  ];
  assert.equal(ultimaReleaseSemver(lista)?.tag_name, "v2.10.0");
  assert.equal(ultimaReleaseSemver([release([], "app-mais-recente")]), null);
  assert.equal(ultimaReleaseSemver([]), null);
});

test("nome gravado em public/downloads: sem barras, acentos ou ponto no começo", () => {
  assert.equal(nomeArquivoSeguro("BioFrequência Setup 1.2.exe"), "BioFrequencia-Setup-1.2.exe");
  assert.equal(nomeArquivoSeguro("../../etc/App.EXE"), "App.exe");
  assert.equal(nomeArquivoSeguro(".oculto.apk"), "oculto.apk");
  assert.equal(nomeArquivoSeguro("sem-extensao"), null);
  assert.equal(nomeArquivoSeguro(".exe"), null);
  assert.equal(nomeArquivoSeguro(""), null);
});

test("nome do arquivo a partir de DESKTOP_DOWNLOAD_URL, ignorando a query", () => {
  assert.equal(nomeArquivoDaUrl("https://cdn.exemplo.com/builds/BioFrequencia%20Setup.exe?sig=abc"), "BioFrequencia-Setup.exe");
  assert.equal(nomeArquivoDaUrl("https://cdn.exemplo.com/baixar"), null);
  assert.equal(nomeArquivoDaUrl("não é url"), null);
});

test("DESKTOP_DOWNLOAD_URL: só HTTPS (HTTP apenas na própria máquina, para teste)", () => {
  assert.equal(enderecoDownloadPermitido("https://cdn.exemplo.com/BioFrequencia.exe?sig=abc"), true);
  assert.equal(enderecoDownloadPermitido("http://cdn.exemplo.com/BioFrequencia.exe"), false);
  assert.equal(enderecoDownloadPermitido("http://127.0.0.1:8080/BioFrequencia.exe"), true);
  assert.equal(enderecoDownloadPermitido("http://localhost/BioFrequencia.exe"), true);
  assert.equal(enderecoDownloadPermitido("ftp://cdn.exemplo.com/BioFrequencia.exe"), false);
  assert.equal(enderecoDownloadPermitido("file:///C:/BioFrequencia.exe"), false);
  assert.equal(enderecoDownloadPermitido("não é url"), false);
});

test("versoes.json: item válido passa; incompleto ou estranho vira null (\"Em breve\")", () => {
  const app = { arquivo: "biofrequencia.apk", tamanho: 10, versao: "v2.1.0", publicado_em: "2026-11-24T20:36:54Z", sha256: SHA };
  const desktop = { arquivo: "BioFrequencia.exe", tamanho: 20, versao: " ", publicado_em: null, sha256: SHA };
  const familia = { arquivo: NOME_APK_FAMILIA, tamanho: 30, versao: "v1.0.0", publicado_em: null, sha256: SHA };
  assert.deepEqual(lerVersoes({ app, desktop, familia, gerado_em: "2026-11-29T00:00:00Z" }), {
    app,
    desktop: { ...desktop, versao: null },
    familia,
    gerado_em: "2026-11-29T00:00:00Z",
  });

  const vazio = { app: null, desktop: null, familia: null, gerado_em: null };
  assert.deepEqual(lerVersoes(null), vazio);
  assert.deepEqual(lerVersoes("texto"), vazio);
  // versoes.json de antes do app Família: o card dele fica "Em breve".
  assert.equal(lerVersoes({ app, desktop }).familia, null);
  assert.equal(lerVersoes({ app: { ...app, sha256: "123" } }).app, null);
  assert.equal(lerVersoes({ app: { ...app, tamanho: 0 } }).app, null);
  assert.equal(lerVersoes({ app: { ...app, arquivo: "../x.apk" } }).app, null);
  // Cada card só aceita o tipo de arquivo dele.
  assert.equal(lerVersoes({ app: desktop }).app, null);
  assert.equal(lerVersoes({ desktop: app }).desktop, null);
  assert.equal(lerVersoes({ familia: desktop }).familia, null);
});

test("o link é sempre do próprio site, nunca do GitHub", () => {
  assert.equal(urlDoDownload({ arquivo: "biofrequencia.apk" }), "/downloads/biofrequencia.apk");
  assert.ok(!urlDoDownload({ arquivo: "BioFrequencia.exe" }).includes("github.com"));
});
