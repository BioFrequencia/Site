"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { Modal } from "./Modal";
import { ROTA_DO_DOCUMENTO, aceiteDoDocumento, ehDocumentoLegal } from "@/lib/documentosLegais";
import type { DocumentoPendente } from "@/lib/types";

/**
 * Aceite obrigatório de uma versão nova dos documentos legais. Só aparece
 * quando a API informa pendências (TERMOS_ATIVOS ligado na API); não fecha
 * sem o aceite.
 */
export function AceiteDocumentos() {
  const [pendentes, setPendentes] = useState<DocumentoPendente[]>([]);
  const [marcado, setMarcado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    Api.aceites({ segundoPlano: true }).then((resposta) => {
      if (ativo && resposta.sucesso && resposta.dados?.termos_ativos) setPendentes(resposta.dados.aceites_pendentes ?? []);
    });
    return () => {
      ativo = false;
    };
  }, []);

  async function aceitar() {
    setEnviando(true);
    setErro("");
    const aceites = pendentes
      .map((p) => p.documento)
      .filter(ehDocumentoLegal)
      .map((id) => aceiteDoDocumento(id));
    const resposta = await Api.aceitar(aceites);
    setEnviando(false);
    if (resposta.status === 409) {
      // O texto mudou desde que esta página abriu: recarrega a versão nova.
      window.location.reload();
      return;
    }
    if (!resposta.sucesso) {
      setErro(resposta.mensagem || "Não foi possível registrar o aceite.");
      return;
    }
    setPendentes(resposta.dados?.aceites_pendentes ?? []);
    setMarcado(false);
  }

  return (
    <Modal titulo="Documentos atualizados" aberto={pendentes.length > 0} fechavel={false}>
      <p>Para continuar usando o BioFrequência, leia e aceite:</p>
      <ul>
        {pendentes.map((p) => (
          <li key={p.documento}>
            {ehDocumentoLegal(p.documento) ? (
              <Link href={ROTA_DO_DOCUMENTO[p.documento]} target="_blank">
                {p.titulo}
              </Link>
            ) : (
              p.titulo
            )}{" "}
            <span className="panel-meta">(versão {p.versao})</span>
            {p.resumo && <div className="panel-meta">{p.resumo}</div>}
          </li>
        ))}
      </ul>
      <label className="filtro-marcar">
        <input type="checkbox" checked={marcado} onChange={(e) => setMarcado(e.target.checked)} />
        Li e aceito os documentos acima.
      </label>
      {erro && <p className="field-error show">{erro}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-primary" disabled={!marcado || enviando} aria-busy={enviando} onClick={aceitar}>
          {enviando ? "Registrando…" : "Aceitar e continuar"}
        </button>
      </div>
    </Modal>
  );
}
