import type { Metadata } from "next";
import { NavPublica } from "./NavPublica";
import { RodapePublico } from "./RodapePublico";
import { AVISO_RASCUNHO, DOCUMENTOS_LEGAIS, type DocumentoLegalId } from "@/lib/documentosLegais";

/** Rascunhos: fora dos buscadores até a revisão jurídica. */
export function metadadosDoDocumento(id: DocumentoLegalId): Metadata {
  return {
    title: `${DOCUMENTOS_LEGAIS[id].titulo} — BioFrequência`,
    robots: { index: false, follow: false },
  };
}

/** Página pública de um documento legal (Termos, Política, Acordo). */
export function DocumentoLegal({ id }: { id: DocumentoLegalId }) {
  const documento = DOCUMENTOS_LEGAIS[id];
  return (
    <>
      <NavPublica />
      <main className="inicio">
        <section className="inicio-secao" aria-labelledby="documento-titulo">
          <div className="inicio-largura documento-legal">
            <p className="aviso-plano aviso-plano--atencao" role="note">
              <strong>{AVISO_RASCUNHO}</strong>
            </p>
            <h1 id="documento-titulo">{documento.titulo}</h1>
            <p className="panel-meta">Versão {documento.versao}</p>
            {documento.secoes.map((secao) => (
              <section key={secao.titulo}>
                <h2>{secao.titulo}</h2>
                {secao.paragrafos.map((paragrafo) => (
                  <p key={paragrafo}>{paragrafo}</p>
                ))}
              </section>
            ))}
          </div>
        </section>
      </main>
      <RodapePublico />
    </>
  );
}
