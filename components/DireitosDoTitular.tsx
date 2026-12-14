"use client";

import { useEffect, useState } from "react";
import { Api } from "@/lib/api";
import { formatarData, formatarDataHora } from "@/lib/format";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import type { EventoConsentimento, TitularLgpd } from "@/lib/types";

const PALAVRA_CONFIRMACAO = "ANONIMIZAR";

/** Os mesmos tipos de lgpd/pedidos.php (helpers/lgpd.php na API). */
export const TIPOS_PEDIDO: Record<string, string> = {
  confirmacao: "Confirmação de que há dados",
  acesso: "Acesso aos dados",
  correcao: "Correção de dados",
  anonimizacao: "Anonimização ou exclusão",
  portabilidade: "Portabilidade",
  informacao: "Informação sobre compartilhamento",
  revogacao: "Revogação de consentimento",
  oposicao: "Oposição a um tratamento",
};

/**
 * Direitos do titular (LGPD) na ficha do aluno e do responsável, só para a
 * gestão: exportar os dados (JSON/CSV) e anonimizar a pedido explícito.
 */
export function DireitosDoTitular({
  titular,
  id,
  nome,
  aoAnonimizar,
}: {
  titular: TitularLgpd;
  id: number;
  nome: string;
  aoAnonimizar?: () => void;
}) {
  const { mostrarToast } = useToast();
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [registrando, setRegistrando] = useState(false);
  const [tipo, setTipo] = useState("acesso");
  const [solicitante, setSolicitante] = useState("");
  const [descricao, setDescricao] = useState("");

  async function registrarPedido() {
    setOcupado(true);
    const resposta = await Api.registrarPedidoTitular({
      tipo,
      titular,
      ...(titular === "aluno" ? { id_aluno: id } : { id_responsavel: id }),
      solicitante: solicitante.trim(),
      descricao: descricao.trim() || undefined,
    });
    setOcupado(false);
    if (!resposta.sucesso || !resposta.dados) {
      mostrarToast(resposta.mensagem || "Não foi possível registrar o pedido.", true);
      return;
    }
    setRegistrando(false);
    mostrarToast(`Pedido registrado. Prazo de resposta: ${formatarData(resposta.dados.prazo_em)}.`);
  }

  async function exportarJson() {
    setOcupado(true);
    const resposta = await Api.exportarTitular(titular, id);
    setOcupado(false);
    if (!resposta.sucesso || !resposta.dados) {
      mostrarToast(resposta.mensagem || "Não foi possível exportar os dados.", true);
      return;
    }
    const blob = new Blob([JSON.stringify(resposta.dados, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${titular}-${id}.json`;
    link.click();
    URL.revokeObjectURL(url);
    mostrarToast("Dados exportados (JSON).");
  }

  async function exportarCsv() {
    setOcupado(true);
    const resultado = await Api.baixarExportacaoCsv(titular, id);
    setOcupado(false);
    mostrarToast(resultado.mensagem, !resultado.sucesso);
  }

  async function anonimizar() {
    setOcupado(true);
    const resposta = await Api.anonimizar(titular, id);
    setOcupado(false);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem || "Não foi possível anonimizar.", true);
      return;
    }
    setConfirmando(false);
    mostrarToast(resposta.mensagem || "Dados anonimizados.");
    aoAnonimizar?.();
  }

  return (
    <div className="ficha-acoes">
      <button type="button" className="btn btn-sm" onClick={exportarJson} disabled={ocupado}>
        Exportar dados (JSON)
      </button>
      <button type="button" className="btn btn-sm" onClick={exportarCsv} disabled={ocupado}>
        Exportar dados (CSV)
      </button>
      <button
        type="button"
        className="btn btn-sm btn-danger"
        onClick={() => {
          setDigitado("");
          setConfirmando(true);
        }}
        disabled={ocupado}
      >
        Anonimizar
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setRegistrando(true)} disabled={ocupado}>
        Registrar pedido do titular
      </button>

      <Modal titulo={`Pedido do titular: ${nome}`} aberto={registrando} onFechar={() => setRegistrando(false)}>
        <p className="panel-meta">A escola tem 15 dias para responder. Acompanhe em Privacidade (LGPD).</p>
        <label htmlFor="pedido-tipo">Pedido</label>
        <select id="pedido-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS_PEDIDO).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
        <label htmlFor="pedido-solicitante">Quem pediu</label>
        <input id="pedido-solicitante" value={solicitante} onChange={(e) => setSolicitante(e.target.value)} maxLength={150} />
        <label htmlFor="pedido-descricao">Detalhes (opcional)</label>
        <textarea id="pedido-descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={1000} />
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setRegistrando(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" disabled={!solicitante.trim() || ocupado} onClick={registrarPedido}>
            Registrar
          </button>
        </div>
      </Modal>

      <Modal titulo={`Anonimizar ${nome}`} aberto={confirmando} onFechar={() => setConfirmando(false)}>
        <p>
          <b>Não tem volta.</b> O nome, os documentos e os contatos são apagados
          {titular === "aluno" ? ", assim como a biometria" : ""}. Os números agregados da escola continuam, sem identificar ninguém.
        </p>
        <p className="panel-meta">Faça isso só a pedido do titular ou do responsável. Registre o pedido em Privacidade (LGPD).</p>
        <label htmlFor="confirmar-anonimizar">
          Digite <b>{PALAVRA_CONFIRMACAO}</b> para confirmar
        </label>
        <input id="confirmar-anonimizar" value={digitado} onChange={(e) => setDigitado(e.target.value)} autoComplete="off" />
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setConfirmando(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-danger" disabled={digitado.trim() !== PALAVRA_CONFIRMACAO || ocupado} onClick={anonimizar}>
            {ocupado ? "Anonimizando…" : "Anonimizar"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

/**
 * Histórico do consentimento da biometria (concedido/revogado). A revogação
 * é o botão "Revogar consentimento" da ficha; ao revogar, a ficha remonta
 * este componente (key) para recarregar.
 */
export function HistoricoConsentimento({ idAluno }: { idAluno: number }) {
  const [eventos, setEventos] = useState<EventoConsentimento[] | null>(null);

  useEffect(() => {
    let ativo = true;
    Api.historicoConsentimento(idAluno).then((resposta) => {
      if (ativo) setEventos(resposta.sucesso ? (resposta.dados?.eventos ?? []) : []);
    });
    return () => {
      ativo = false;
    };
  }, [idAluno]);

  if (!eventos) return <p className="panel-meta">Carregando o histórico do consentimento…</p>;

  return (
    <div>
      <h3>Histórico do consentimento da biometria</h3>
      {eventos.length === 0 ? (
        <p className="panel-meta">Nenhum consentimento registrado.</p>
      ) : (
        <ul>
          {eventos.map((evento, indice) => (
            <li key={indice}>
              {evento.acao === "concedido" ? "Concedido" : "Revogado"} em {formatarDataHora(evento.criado_em)}
              {evento.nome_responsavel ? ` por ${evento.nome_responsavel}` : ""}
              {evento.registrado_por ? ` (registrado por ${evento.registrado_por})` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
