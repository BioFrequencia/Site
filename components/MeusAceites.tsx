"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { formatarDataHora } from "@/lib/format";
import { DOCUMENTOS_LEGAIS, ROTA_DO_DOCUMENTO } from "@/lib/documentosLegais";
import { Esqueleto } from "./Esqueleto";
import type { MeusAceites } from "@/lib/types";

/** "Meus aceites" (Conta): os documentos vigentes e o que esta conta já aceitou. */
export function MeusAceitesPainel() {
  const [dados, setDados] = useState<MeusAceites | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    Api.aceites().then((resposta) => {
      if (!ativo) return;
      if (resposta.sucesso && resposta.dados) setDados(resposta.dados);
      else setErro(resposta.mensagem || "Não foi possível carregar os aceites.");
    });
    return () => {
      ativo = false;
    };
  }, []);

  if (erro) return <div className="error-block">{erro}</div>;
  if (!dados) return <Esqueleto variante="lista" texto="Carregando os aceites…" />;

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Documentos</h2>
      </div>
      <ul>
        {Object.values(DOCUMENTOS_LEGAIS).map((documento) => (
          <li key={documento.id}>
            <Link href={ROTA_DO_DOCUMENTO[documento.id]} target="_blank">
              {documento.titulo}
            </Link>{" "}
            <span className="panel-meta">versão {documento.versao}</span>
          </li>
        ))}
      </ul>
      <h2>Meus aceites</h2>
      {dados.aceites.length === 0 ? (
        <p className="panel-meta">Nenhum aceite registrado nesta conta.</p>
      ) : (
        <ul>
          {dados.aceites.map((aceite) => (
            <li key={`${aceite.documento}-${aceite.versao}-${aceite.aceito_em}`}>
              <b>{aceite.titulo}</b> (versão {aceite.versao}) — aceito em {formatarDataHora(aceite.aceito_em)}
              <div className="panel-meta">Hash do texto: {aceite.hash_sha256.slice(0, 16)}…</div>
            </li>
          ))}
        </ul>
      )}
      {dados.aceites_pendentes.length > 0 && (
        <p className="panel-meta">Pendentes: {dados.aceites_pendentes.map((p) => p.titulo).join(", ")}.</p>
      )}
    </div>
  );
}
