import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { NavPublica } from "@/components/NavPublica";
import { VERSOES_VAZIAS, ehInstalador, formatarTamanho, lerVersoes, urlDoDownload, type ItemDownload } from "@/lib/downloads";
import { formatarData } from "@/lib/format";

export const metadata = {
  title: "Downloads — BioFrequência",
};

// Os arquivos são servidos pelo próprio site: o "prebuild"
// (scripts/baixar-versoes.mjs) baixa os APKs e o .exe da última release
// vX.Y.Z de cada repositório para public/downloads/ e descreve o que conseguiu no versoes.json, lido aqui uma vez, no build.
// O que não foi baixado aparece como "Em breve" - nunca um link para o
// GitHub nem um link quebrado.
function carregarVersoes() {
  try {
    const texto = fs.readFileSync(path.join(process.cwd(), "public", "downloads", "versoes.json"), "utf8");
    return lerVersoes(JSON.parse(texto));
  } catch {
    return VERSOES_VAZIAS;
  }
}

const VERSOES = carregarVersoes();

function DetalhesDownload({ item }: { item: ItemDownload }) {
  return (
    <dl className="download-detalhes">
      {item.versao && (
        <div>
          <dt>Versão</dt>
          <dd>{item.versao}</dd>
        </div>
      )}
      <div>
        <dt>Tamanho</dt>
        <dd>{formatarTamanho(item.tamanho)}</dd>
      </div>
      {item.publicado_em && (
        <div>
          <dt>Publicado em</dt>
          <dd>{formatarData(item.publicado_em)}</dd>
        </div>
      )}
      <div className="download-detalhes-hash">
        <dt>SHA-256</dt>
        <dd>
          <code>{item.sha256}</code>
        </dd>
      </div>
    </dl>
  );
}

function BotaoIndisponivel() {
  // Sem link: oferecer um download que não existe é pior que dizer que
  // ainda não está pronto.
  return (
    <button type="button" className="btn" disabled>
      <Icon name="download" /> Indisponível no momento
    </button>
  );
}

export default function DownloadsPage() {
  const { app, desktop, familia } = VERSOES;

  return (
    <>
      <NavPublica />

      <main className="downloads-shell">
        <header className="downloads-header">
          <h1>Baixe o software e os apps</h1>
          <p>
            Além do painel web, o BioFrequência tem um software desktop (Windows) para a coordenação, um
            app de celular para o check-in biométrico do aluno e o app BioFrequência Família para os
            responsáveis.
          </p>
        </header>

        <div className="download-cards">
          <section className="download-card" aria-labelledby="download-desktop">
            <h2 id="download-desktop">
              <Icon name="desktop" />
              Software desktop (Windows)
              {!desktop && <span className="selo-em-breve">Em breve</span>}
            </h2>
            <p>
              Para o computador da coordenação: as mesmas telas deste painel — dashboard, alertas,
              entradas e saídas, presenças, turmas e alunos, responsáveis, avisos às famílias, escola e
              relatórios — com a mesma conta, o mesmo tema e os mesmos sons.
            </p>
            {desktop ? (
              <>
                <DetalhesDownload item={desktop} />
                <a href={urlDoDownload(desktop)} download className="btn btn-primary">
                  <Icon name="download" /> Baixar para Windows
                </a>
                <p className="download-nota">
                  Windows 10 ou 11 (64 bits).{" "}
                  {ehInstalador(desktop.arquivo)
                    ? "Abra o arquivo baixado e siga os passos do instalador."
                    : "É um arquivo só, sem instalação."}{" "}
                  Se o Windows avisar que
                  protegeu o computador, clique em &ldquo;Mais informações&rdquo; &rsaquo; &ldquo;Executar
                  assim mesmo&rdquo;.
                </p>
              </>
            ) : (
              <>
                <BotaoIndisponivel />
                <p className="download-nota">Enquanto isso, tudo isso já funciona aqui no painel web.</p>
              </>
            )}
          </section>

          <section className="download-card" aria-labelledby="download-android">
            <h2 id="download-android">
              <Icon name="smartphone" />
              App de biometria (Android)
              {!app && <span className="selo-em-breve">Em breve</span>}
            </h2>
            <p>
              Para os tablets e celulares da coordenação: cadastra a biometria facial dos alunos e
              registra a presença sozinho ao reconhecê-los na entrada.
            </p>
            {app ? (
              <>
                <DetalhesDownload item={app} />
                <a href={urlDoDownload(app)} download className="btn btn-primary">
                  <Icon name="download" /> Baixar APK
                </a>
                <p className="download-nota">
                  Para instalar, o celular precisa permitir aplicativos de fora da Play Store:
                  Ajustes &rsaquo; Segurança &rsaquo; Instalar apps desconhecidos.
                </p>
              </>
            ) : (
              <>
                <BotaoIndisponivel />
                <p className="download-nota">O APK volta a aparecer aqui na próxima atualização do site.</p>
              </>
            )}
          </section>

          <section className="download-card" aria-labelledby="download-familia">
            <h2 id="download-familia">
              <Icon name="smartphone" />
              BioFrequência Família (Android)
              {!familia && <span className="selo-em-breve">Em breve</span>}
            </h2>
            <p>
              App para os responsáveis acompanharem as entradas, as saídas e os avisos dos filhos.
              Disponível para as escolas do plano Pro.
            </p>
            {familia ? (
              <>
                <DetalhesDownload item={familia} />
                <a href={urlDoDownload(familia)} download className="btn btn-primary">
                  <Icon name="download" /> Baixar o app Família
                </a>
                <p className="download-nota">
                  Para instalar, o celular precisa permitir aplicativos de fora da Play Store:
                  Ajustes &rsaquo; Segurança &rsaquo; Instalar apps desconhecidos.
                </p>
              </>
            ) : (
              <>
                <BotaoIndisponivel />
                <p className="download-nota">O app aparece aqui assim que a primeira versão for publicada.</p>
              </>
            )}
          </section>
        </div>

        <section className="downloads-note" aria-labelledby="como-usar-app">
          <h2 id="como-usar-app">Como usar o app de biometria</h2>
          <ol>
            <li>
              Baixe o APK acima no tablet ou celular da coordenação e instale (o Android vai pedir
              permissão para instalar um app de fora da Play Store).
            </li>
            <li>
              Entre com a mesma conta da coordenação usada neste site. O app só mostra os alunos da sua
              escola, cadastrados em <Link href="/turmas">Turmas e alunos</Link>.
            </li>
            <li>
              Em &quot;Cadastrar biometria&quot;, escolha o aluno, confira nome e data de nascimento,
              registre o consentimento do responsável e tire as três fotos do rosto. As fotos não saem
              do aparelho: o sistema guarda só um código numérico do rosto, cifrado.
            </li>
            <li>
              Em &quot;Identificar aluno&quot;, cada aluno olha para a câmera na chegada. Reconhecido, a
              presença é registrada na hora e aparece em <Link href="/presencas">Presenças</Link>, sem
              lançamento manual. Se não for reconhecido, a presença pode ser registrada à mão, no app ou
              aqui no site.
            </li>
          </ol>
        </section>
      </main>
    </>
  );
}
