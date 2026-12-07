"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { formatarData, formatarDataHora, plural } from "@/lib/format";
import {
  ajusteDoFormulario,
  NOMES_DOS_CICLOS,
  NOMES_DOS_PLANOS,
  ROTULOS_MOTIVO_ACESSO,
  ROTULOS_SITUACAO_ASSINATURA,
  type FormularioDeAjuste,
} from "@/lib/plano";
import type { EscolaAssinatura, ListaAssinaturas, PlanoEscola, SituacaoAssinatura } from "@/lib/types";
import { Esqueleto } from "./Esqueleto";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { Paginacao } from "./Paginacao";
import { useToast } from "./Toast";

const SITUACOES = Object.keys(ROTULOS_SITUACAO_ASSINATURA) as SituacaoAssinatura[];

/** As opções do ajuste, na ordem do que mais se usa. */
const OPCOES_DE_AJUSTE: { valor: SituacaoAssinatura; rotulo: string }[] = [
  { valor: "cortesia", rotulo: "Cortesia (Pro sem cobrança)" },
  { valor: "ativa", rotulo: "Paga (pagamento feito fora do Asaas)" },
  { valor: "aguardando_pagamento", rotulo: "Aguardando o primeiro pagamento" },
  { valor: "em_atraso", rotulo: "Mensalidade em atraso" },
  { valor: "cancelada", rotulo: "Cancelada" },
  { valor: "sem_assinatura", rotulo: "Sem assinatura" },
];

/**
 * Administração › Assinaturas: o plano e o pagamento de cada escola, quantas
 * ficariam bloqueadas com a cobrança ligada, o que falta configurar do
 * Asaas e os últimos avisos dele. O ajuste à mão (cortesia, pagamento fora
 * do Asaas, troca de plano, observação) não muda nada no Asaas.
 */
export function AbaAssinaturas() {
  const { mostrarToast } = useToast();
  const [lista, setLista] = useState<ListaAssinaturas | null>(null);
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<SituacaoAssinatura | "">("");
  const [pagina, setPagina] = useState(1);
  const [ajustando, setAjustando] = useState<EscolaAssinatura | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.adminAssinaturas(busca.trim(), situacao || null, pagina);
    if (resposta.sucesso && resposta.dados) {
      setLista(resposta.dados);
    } else {
      mostrarToast(resposta.mensagem, true);
    }
  }, [busca, situacao, pagina, mostrarToast]);

  useEffect(() => {
    const espera = setTimeout(carregar, 250);
    return () => clearTimeout(espera);
  }, [carregar]);

  if (!lista) return <Esqueleto variante="lista" texto="Carregando as assinaturas…" />;

  return (
    <>
      <section className="panel secao" aria-labelledby="assinaturas-resumo">
        <div className="panel-head">
          <h2 id="assinaturas-resumo">Cobrança</h2>
          <span className={lista.cobranca_ativa ? "badge badge--enviada" : "badge badge--neutral"}>
            {lista.cobranca_ativa ? "Ligada" : "Desligada"}
          </span>
        </div>
        {lista.configuracao_faltando.length > 0 && (
          <div className="aviso-plano aviso-plano--perigo" role="alert">
            <Icon name="warningCircle" />
            <span>
              Falta configurar no servidor: <b>{lista.configuracao_faltando.join(", ")}</b>. Sem isso, nenhuma escola consegue assinar.
            </span>
          </div>
        )}
        {lista.bloqueadas_com_cobranca > 0 && (
          <div className={`aviso-plano ${lista.cobranca_ativa ? "aviso-plano--perigo" : "aviso-plano--atencao"}`} role="status">
            <Icon name="lock" />
            <span>
              {lista.cobranca_ativa
                ? `${plural(lista.bloqueadas_com_cobranca, "escola está bloqueada", "escolas estão bloqueadas")} agora.`
                : `${plural(lista.bloqueadas_com_cobranca, "escola ficaria bloqueada", "escolas ficariam bloqueadas")} se a cobrança fosse ligada hoje. Dê cortesia ou registre o pagamento das que devem continuar usando antes de ligar.`}
            </span>
          </div>
        )}
        <p className="results-caption">
          {SITUACOES.filter((s) => lista.totais[s] > 0)
            .map((s) => `${ROTULOS_SITUACAO_ASSINATURA[s]}: ${lista.totais[s]}`)
            .join(" · ") || "Nenhuma escola usando o sistema ainda."}
        </p>
      </section>

      <div className="panel secao">
        <div className="filter-bar">
          <div className="filtro">
            <label htmlFor="assinaturas-busca" className="filtro-rotulo">
              Buscar escola
            </label>
            <div className="search-box busca-estreita">
              <Icon name="search" />
              <input
                id="assinaturas-busca"
                type="search"
                placeholder="Nome, município ou código CIE"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setPagina(1);
                }}
              />
            </div>
          </div>
          <div className="filtro">
            <label htmlFor="assinaturas-situacao" className="filtro-rotulo">
              Situação
            </label>
            <select
              id="assinaturas-situacao"
              className="filter-select"
              value={situacao}
              onChange={(e) => {
                setSituacao(e.target.value as SituacaoAssinatura | "");
                setPagina(1);
              }}
            >
              <option value="">Todas</option>
              {SITUACOES.map((s) => (
                <option key={s} value={s}>
                  {ROTULOS_SITUACAO_ASSINATURA[s]}
                </option>
              ))}
            </select>
          </div>
          <span className="panel-meta filtro-total" aria-live="polite">
            {plural(lista.total_registros, "escola", "escolas")}
          </span>
        </div>
        <div className="tabela-rolavel">
          <table className="data-table tabela-cartoes">
            <caption className="sr-only">Plano e pagamento de cada escola</caption>
            <thead>
              <tr>
                <th>Escola</th>
                <th>Plano</th>
                <th>Situação</th>
                <th>Datas</th>
                <th>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lista.escolas.map((escola) => (
                <tr key={escola.id_escola}>
                  <td className="celula-titulo">
                    <b>{escola.nome_escola}</b>
                    <div className="panel-meta">
                      {escola.municipio ?? "-"} · {plural(escola.contas_ativas, "conta ativa", "contas ativas")}
                    </div>
                    {escola.observacao && <div className="panel-meta">Obs.: {escola.observacao}</div>}
                  </td>
                  <td data-label="Plano">
                    {escola.plano ? NOMES_DOS_PLANOS[escola.plano] : "-"}
                    {escola.plano && escola.ciclo && ` · ${NOMES_DOS_CICLOS[escola.ciclo]}`}
                    {escola.plano_pendente && <div className="panel-meta">Troca para o {NOMES_DOS_PLANOS[escola.plano_pendente]}</div>}
                    <div className="panel-meta">
                      Em uso: {NOMES_DOS_PLANOS[escola.plano_efetivo]}
                      {escola.envio_automatico ? " (envio automático)" : ""}
                    </div>
                  </td>
                  <td data-label="Situação">
                    <span className="badge badge--neutral">{ROTULOS_SITUACAO_ASSINATURA[escola.situacao]}</span>
                    <div>
                      <span className={escola.acesso === "bloqueado" ? "badge badge--erro" : "badge badge--enviada"}>
                        {escola.acesso === "bloqueado" ? "Bloqueada" : "Liberada"}
                        {lista.cobranca_ativa ? "" : " com a cobrança"}
                      </span>
                    </div>
                    <div className="panel-meta">{ROTULOS_MOTIVO_ACESSO[escola.motivo_acesso] ?? escola.motivo_acesso}</div>
                    {escola.em_carencia && <div className="panel-meta">Em carência</div>}
                  </td>
                  <td data-label="Datas">
                    {escola.vencimento && <div className="panel-meta">Vence: {formatarData(escola.vencimento)}</div>}
                    {escola.pago_ate && <div className="panel-meta">Pago até: {formatarData(escola.pago_ate)}</div>}
                    {escola.em_atraso_desde && <div className="panel-meta">Em atraso desde: {formatarData(escola.em_atraso_desde)}</div>}
                    {escola.acesso_ate && <div className="panel-meta">Acesso até: {formatarData(escola.acesso_ate)}</div>}
                    {escola.teste_ate && <div className="panel-meta">Teste até: {formatarData(escola.teste_ate)}</div>}
                    {escola.pagador_nome && (
                      <div className="panel-meta">
                        Paga: {escola.pagador_nome}
                        {escola.pagador_email ? ` (${escola.pagador_email})` : ""}
                      </div>
                    )}
                    {escola.atualizado_em && (
                      <div className="panel-meta">
                        Mudou em {formatarDataHora(escola.atualizado_em)}
                        {escola.atualizado_por ? ` por ${escola.atualizado_por}` : ""}
                      </div>
                    )}
                  </td>
                  <td className="celula-acoes">
                    <button type="button" className="btn btn-sm" onClick={() => setAjustando(escola)}>
                      Ajustar
                      <span className="sr-only"> — {escola.nome_escola}</span>
                    </button>
                    {escola.link_pagamento && (
                      <a className="btn btn-sm" href={escola.link_pagamento} target="_blank" rel="noopener noreferrer">
                        Cobrança
                        <span className="sr-only"> de {escola.nome_escola} (abre em outra aba)</span>
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacao pagina={pagina} totalPaginas={Math.max(1, lista.total_paginas)} onMudar={setPagina} />
      </div>

      <section className="panel panel-tabela secao" aria-labelledby="assinaturas-eventos">
        <div className="panel-head">
          <h2 id="assinaturas-eventos">Últimos avisos do Asaas</h2>
        </div>
        {lista.eventos_recentes.length === 0 ? (
          <div className="empty-state">
            <Icon name="inbox" />
            <p>Nenhum aviso recebido ainda.</p>
          </div>
        ) : (
          <table className="data-table tabela-cartoes">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Escola</th>
                <th>Recebido</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {lista.eventos_recentes.map((evento) => (
                <tr key={evento.id_evento}>
                  <td className="celula-titulo">
                    <code>{evento.tipo}</code>
                  </td>
                  <td data-label="Escola">{evento.id_escola ?? "-"}</td>
                  <td data-label="Recebido">{formatarDataHora(evento.recebido_em)}</td>
                  <td data-label="Resultado">
                    {evento.erro ? (
                      <span className="erro-envio">{evento.erro}</span>
                    ) : evento.processado_em ? (
                      <span className="badge badge--enviada">Processado</span>
                    ) : (
                      <span className="badge badge--pendente">Na fila</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {ajustando && (
        <ModalAjuste
          escola={ajustando}
          onFechar={() => setAjustando(null)}
          onSalvo={(mensagem, aviso) => {
            setAjustando(null);
            mostrarToast(aviso ? `${mensagem} ${aviso}` : mensagem);
            carregar();
          }}
        />
      )}
    </>
  );
}

function ModalAjuste({
  escola,
  onFechar,
  onSalvo,
}: {
  escola: EscolaAssinatura;
  onFechar: () => void;
  onSalvo: (mensagem: string, aviso: string | null) => void;
}) {
  const [formulario, setFormulario] = useState<FormularioDeAjuste>({
    situacao: escola.situacao === "sem_assinatura" ? "cortesia" : escola.situacao,
    plano: escola.plano ?? "",
    pago_ate: escola.pago_ate ?? "",
    observacao: escola.observacao ?? "",
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function mudar(mudancas: Partial<FormularioDeAjuste>) {
    setFormulario((atual) => ({ ...atual, ...mudancas }));
    setErro(null);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const resultado = ajusteDoFormulario(escola.id_escola, formulario);
    if ("erro" in resultado) {
      setErro(resultado.erro);
      return;
    }
    setSalvando(true);
    const resposta = await Api.adminAtualizarAssinatura(resultado.ajuste);
    setSalvando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      return;
    }
    onSalvo(resposta.mensagem, resposta.dados?.aviso ?? null);
  }

  const cortesia = formulario.situacao === "cortesia";
  return (
    <Modal titulo={`Plano de ${escola.nome_escola}`} aberto onFechar={onFechar}>
      <form onSubmit={salvar} noValidate>
        <p className="results-caption">Nada muda no Asaas: uma assinatura viva lá continua cobrando. Fica registrado quem mudou e quando.</p>
        <div className="modal-field">
          <label htmlFor="ajuste-situacao">Situação</label>
          <select id="ajuste-situacao" value={formulario.situacao} onChange={(e) => mudar({ situacao: e.target.value as SituacaoAssinatura })}>
            {OPCOES_DE_AJUSTE.map((opcao) => (
              <option key={opcao.valor} value={opcao.valor}>
                {opcao.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="modal-field-row">
          <div className="modal-field">
            <label htmlFor="ajuste-plano">Plano</label>
            <select
              id="ajuste-plano"
              value={cortesia ? "pro" : formulario.plano}
              disabled={cortesia}
              onChange={(e) => mudar({ plano: e.target.value as PlanoEscola | "" })}
            >
              <option value="">Manter</option>
              <option value="basico">Básico</option>
              <option value="pro">Pro</option>
            </select>
          </div>
          <div className="modal-field">
            <label htmlFor="ajuste-pago-ate">Pago até</label>
            <input id="ajuste-pago-ate" type="date" value={formulario.pago_ate} onChange={(e) => mudar({ pago_ate: e.target.value })} />
          </div>
        </div>
        <div className="modal-field">
          <label htmlFor="ajuste-observacao">Observação (opcional)</label>
          <textarea
            id="ajuste-observacao"
            rows={2}
            maxLength={300}
            placeholder="Ex.: escola parceira; empenho nº 123"
            value={formulario.observacao}
            onChange={(e) => mudar({ observacao: e.target.value })}
          />
        </div>
        {erro && (
          <p className="field-error show" role="alert">
            {erro}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={salvando} aria-busy={salvando}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
