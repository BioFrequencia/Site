"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Topbar } from "@/components/Topbar";
import { Paginacao } from "@/components/Paginacao";
import { Esqueleto } from "@/components/Esqueleto";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { formatarDataHora, formatarTelefone, nomeDeExibicao } from "@/lib/format";
import { rotuloTipoAviso } from "@/lib/avisos";
import { remetenteLegivel } from "@/lib/envio";
import { acaoManualDaNotificacao, seloDoEnvio } from "@/lib/mensagens";
import type { Notificacao, StatusNotificacao } from "@/lib/types";

type Origem = "" | "manual" | "automatico";

/**
 * Notificações: o histórico do que saiu para os responsáveis - os avisos
 * automáticos e as mensagens da coordenação (quem enviou, quando, por qual
 * canal e a situação). Pendente: sem envio automático, a coordenação manda
 * pelo link (WhatsApp ou e-mail) e marca como avisada. Erro: mostra por que o provedor recusou;
 * dá para tentar de novo ou, se a família foi avisada por fora, marcar como
 * avisada - e a lista mostra quem confirmou, sem fingir que o sistema enviou.
 */
export default function NotificacoesPage() {
  const { mostrarToast } = useToast();
  // Plano sem envio automático: "Tentar de novo" não manda nada (é do Pro); fica o link para mandar à mão.
  const envioAutomatico = useAuth().plano?.envio_automatico !== false;
  const [status, setStatus] = useState<StatusNotificacao | "">("pendente");
  const [origem, setOrigem] = useState<Origem>("");
  const [pagina, setPagina] = useState(1);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [totalRegistros, setTotalRegistros] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<number | null>(null);

  async function carregar() {
    setCarregando(true);
    const resposta = await Api.listarNotificacoes(status || null, pagina, undefined, origem || null);
    if (resposta.sucesso && resposta.dados) {
      setNotificacoes(resposta.dados.notificacoes);
      setTotalPaginas(resposta.dados.total_paginas);
      setTotalRegistros(resposta.dados.total_registros);
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
    setCarregando(false);
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, origem, pagina]);

  async function marcarEnviada(notificacao: Notificacao) {
    setOcupada(notificacao.id_notificacao);
    const resposta = await Api.marcarNotificacaoEnviada(notificacao.id_notificacao);
    setOcupada(null);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast(resposta.mensagem);
    carregar();
  }

  async function tentarDeNovo(notificacao: Notificacao) {
    setOcupada(notificacao.id_notificacao);
    const resposta = await Api.reenviarNotificacao(notificacao.id_notificacao);
    setOcupada(null);
    const falhou = !resposta.sucesso || resposta.dados?.status === "erro";
    const motivo = falhou && resposta.dados?.erro ? ` Motivo: ${resposta.dados.erro}` : "";
    mostrarToast(resposta.mensagem + motivo, falhou);
    carregar();
  }

  return (
    <>
      <Topbar
        titulo="Notificações"
        subtitulo={`Avisos automáticos e mensagens da coordenação aos responsáveis · ${totalRegistros} neste filtro.`}
        acoes={
          <Link href="/notificacoes/enviar" className="btn btn-primary">
            <Icon name="send" /> Enviar mensagem
          </Link>
        }
      />
      <div className="filter-bar">
        <div className="filtro" role="group" aria-labelledby="filtro-situacao-envio">
          <span id="filtro-situacao-envio" className="filtro-rotulo">
            Situação
          </span>
          <div className="pill-group">
            {[
              { valor: "pendente" as const, rotulo: "Pendentes" },
              { valor: "erro" as const, rotulo: "Com falha no envio" },
              { valor: "enviada" as const, rotulo: "Enviadas" },
              { valor: "" as const, rotulo: "Todas" },
            ].map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                aria-pressed={status === opcao.valor}
                className={`filter-pill${status === opcao.valor ? " active" : ""}`}
                onClick={() => {
                  setStatus(opcao.valor);
                  setPagina(1);
                }}
              >
                {opcao.rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-origem" className="filtro-rotulo">
            Origem
          </label>
          <select
            id="filtro-origem"
            className="filter-select"
            value={origem}
            onChange={(e) => {
              setOrigem(e.target.value as Origem);
              setPagina(1);
            }}
          >
            <option value="">Automáticas e da coordenação</option>
            <option value="manual">Enviadas pela coordenação</option>
            <option value="automatico">Avisos automáticos</option>
          </select>
        </div>
      </div>
      {erro && (
        <div className="error-block" role="alert">
          {erro}
        </div>
      )}
      {carregando && <Esqueleto variante="lista" texto="Carregando notificações…" />}
      {!carregando && (
        <div className="panel panel-tabela">
          {notificacoes.length === 0 ? (
            <div className="empty-state">
              <Icon name="bell" />
              <p>
                {status === "pendente"
                  ? "Nenhuma notificação pendente. Os avisos automáticos e as mensagens da coordenação esperando envio aparecem aqui."
                  : "Nenhuma notificação com esses filtros."}
              </p>
            </div>
          ) : (
            <table className="data-table tabela-cartoes">
              <caption className="sr-only">Notificações aos responsáveis</caption>
              <thead>
                <tr>
                  <th>Aluno</th>
                  <th>Responsável</th>
                  <th>Mensagem</th>
                  <th>Quem e quando</th>
                  <th>Situação</th>
                  <th>
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {notificacoes.map((notificacao) => {
                  const selo = seloDoEnvio(notificacao.status_notificacao);
                  const quando = notificacao.criado_em ?? notificacao.data_envio_notificacao;
                  // Não saiu sozinha: o link para mandar à mão (WhatsApp ou e-mail).
                  const acaoManual = acaoManualDaNotificacao(notificacao);
                  return (
                    <tr key={notificacao.id_notificacao}>
                      <td className="celula-titulo">
                        <Link href={`/turmas/${notificacao.id_aluno}`}>{nomeDeExibicao(notificacao.nome_aluno)}</Link>
                      </td>
                      <td data-label="Responsável">
                        {notificacao.nome_responsavel}
                        <div className="panel-meta">
                          {formatarTelefone(notificacao.telefone_responsavel)}
                          {notificacao.email_responsavel ? ` · ${notificacao.email_responsavel}` : ""}
                        </div>
                      </td>
                      <td data-label="Mensagem" style={{ maxWidth: 320 }}>
                        <div className="panel-meta">
                          {rotuloTipoAviso(notificacao.tipo_aviso)}
                          {notificacao.canal && notificacao.canal !== "manual" && ` · ${notificacao.canal === "email" ? "e-mail" : "WhatsApp"}`}
                        </div>
                        <MensagemNotificacao mensagem={notificacao.mensagem} />
                      </td>
                      <td data-label="Quem e quando">
                        {notificacao.enviado_por ?? "Automático"}
                        <div className="panel-meta">{quando ? formatarDataHora(quando) : "-"}</div>
                      </td>
                      <td data-label="Situação">
                        {notificacao.forma_envio === "manual" ? (
                          <>
                            <span className="badge badge--enviada">Avisada pela escola</span>
                            <div className="panel-meta">
                              {notificacao.confirmado_por ? `Confirmada por ${notificacao.confirmado_por}` : "Confirmada pela escola"}
                              {notificacao.confirmado_em ? ` · ${formatarDataHora(notificacao.confirmado_em)}` : ""}
                            </div>
                          </>
                        ) : (
                          <>
                            <span className={selo.classe}>{selo.texto}</span>
                            {notificacao.status_notificacao === "enviada" && notificacao.data_envio_notificacao && (
                              <div className="panel-meta">{formatarDataHora(notificacao.data_envio_notificacao)}</div>
                            )}
                            {notificacao.status_notificacao === "enviada" && notificacao.remetente_envio && (
                              <div className="panel-meta">Saiu por {remetenteLegivel(notificacao.remetente_envio)}</div>
                            )}
                          </>
                        )}
                        {notificacao.status_notificacao === "erro" && notificacao.erro_envio && (
                          <div className="erro-envio">{notificacao.erro_envio}</div>
                        )}
                      </td>
                      <td className="celula-acoes">
                        {notificacao.status_notificacao === "erro" && envioAutomatico && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => tentarDeNovo(notificacao)}
                            disabled={ocupada === notificacao.id_notificacao}
                          >
                            {ocupada === notificacao.id_notificacao ? "Tentando…" : "Tentar de novo"}
                            <span className="sr-only"> — aviso para {notificacao.nome_responsavel}</span>
                          </button>
                        )}
                        {acaoManual && (
                          <a
                            className="btn btn-sm"
                            href={acaoManual.href}
                            target={acaoManual.href.startsWith("mailto:") ? undefined : "_blank"}
                            rel="noopener noreferrer"
                          >
                            {acaoManual.rotulo}
                            <span className="sr-only">
                              {" "}
                              — {notificacao.nome_responsavel}
                              {acaoManual.href.startsWith("mailto:") ? " (abre o programa de e-mail)" : " (abre em outra aba)"}
                            </span>
                          </a>
                        )}
                        {notificacao.status_notificacao !== "enviada" && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            title="Use depois de mandar pelo link, ou quando a família já foi avisada por outro meio (telefone, pessoalmente)."
                            onClick={() => marcarEnviada(notificacao)}
                            disabled={ocupada === notificacao.id_notificacao}
                          >
                            {ocupada === notificacao.id_notificacao ? "Salvando…" : "Marcar como avisada"}
                            <span className="sr-only"> — aviso para {notificacao.nome_responsavel}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <Paginacao pagina={pagina} totalPaginas={totalPaginas} onMudar={setPagina} />
        </div>
      )}
    </>
  );
}

/**
 * Sem provedor de WhatsApp configurado, a API guarda a mensagem como um
 * link wa.me pronto (helpers/contatoResponsavel.php). Mostrar a URL crua
 * na tabela não ajudava ninguém: vira um botão que abre a conversa com o
 * texto já preenchido, e o texto aparece legível embaixo.
 */
function MensagemNotificacao({ mensagem }: { mensagem: string }) {
  if (!mensagem.startsWith("https://wa.me/")) return <>{mensagem}</>;
  let texto = "";
  try {
    texto = new URL(mensagem).searchParams.get("text") ?? "";
  } catch {
    return <>{mensagem}</>;
  }
  return (
    <>
      <a href={mensagem} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
        Abrir no WhatsApp
      </a>
      {texto && <div className="panel-meta" style={{ marginTop: 8 }}>{texto}</div>}
    </>
  );
}
