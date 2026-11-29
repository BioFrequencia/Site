import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_ARQUIVO_BYTES,
  NOME_APK,
  ehInstalador,
  enderecoDownloadPermitido,
  escolherAssetApk,
  escolherAssetDesktop,
  excedeLimite,
  formatarTamanho,
  lerVersoes,
  nomeArquivoDaUrl,
  nomeArquivoSeguro,
  urlDoDownload,
  versaoDaRelease,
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

test("APK: o de nome fixo publicado pelo workflow do App, ou o primeiro .apk", () => {
  const fixo = asset(NOME_APK);
  assert.equal(escolherAssetApk(release([asset("outro.apk"), fixo, asset("notas.txt")])), fixo);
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

test("versão: tag numérica, ou o versionCode da release fixa do App", () => {
  assert.equal(versaoDaRelease({ tag_name: "v1.2.0", body: null }), "v1.2.0");
  assert.equal(versaoDaRelease({ tag_name: "2.0.1-beta.1", body: null }), "2.0.1-beta.1");
  assert.equal(
    versaoDaRelease({ tag_name: "app-mais-recente", body: "APK gerado automaticamente a partir do commit abc123 (versionCode 87)." }),
    "build 87",
  );
  assert.equal(versaoDaRelease({ tag_name: "app-mais-recente", body: "" }), null);
  assert.equal(versaoDaRelease({ tag_name: "app-mais-recente" }), null);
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
  const app = { arquivo: "biofrequencia.apk", tamanho: 10, versao: "build 3", publicado_em: "2026-11-24T20:36:54Z", sha256: SHA };
  const desktop = { arquivo: "BioFrequencia.exe", tamanho: 20, versao: " ", publicado_em: null, sha256: SHA };
  assert.deepEqual(lerVersoes({ app, desktop, gerado_em: "2026-11-29T00:00:00Z" }), {
    app,
    desktop: { ...desktop, versao: null },
    gerado_em: "2026-11-29T00:00:00Z",
  });

  assert.deepEqual(lerVersoes(null), { app: null, desktop: null, gerado_em: null });
  assert.deepEqual(lerVersoes("texto"), { app: null, desktop: null, gerado_em: null });
  assert.equal(lerVersoes({ app: { ...app, sha256: "123" } }).app, null);
  assert.equal(lerVersoes({ app: { ...app, tamanho: 0 } }).app, null);
  assert.equal(lerVersoes({ app: { ...app, arquivo: "../x.apk" } }).app, null);
  // Cada card só aceita o tipo de arquivo dele.
  assert.equal(lerVersoes({ app: desktop }).app, null);
  assert.equal(lerVersoes({ desktop: app }).desktop, null);
});

test("o link é sempre do próprio site, nunca do GitHub", () => {
  assert.equal(urlDoDownload({ arquivo: "biofrequencia.apk" }), "/downloads/biofrequencia.apk");
  assert.ok(!urlDoDownload({ arquivo: "BioFrequencia.exe" }).includes("github.com"));
});
