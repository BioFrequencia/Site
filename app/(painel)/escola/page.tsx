"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Topbar } from "@/components/Topbar";
import { Esqueleto } from "@/components/Esqueleto";
import { Icon } from "@/components/Icon";
import { Interruptor } from "@/components/Interruptor";
import { MostrarMais, useListaParcial } from "@/components/MostrarMais";
import { useToast } from "@/components/Toast";
import { Modal } from "@/components/Modal";
import { ModalAprovacao } from "@/components/ModalAprovacao";
import { AbaAnoLetivo } from "@/components/AnoLetivo";
import { AbaEnvioAutomatico } from "@/components/EnvioAutomatico";
import { AbaPlano } from "@/components/PlanoDaEscola";
import { escolaBloqueada, limiteDeContas, textoDoUsoDaEquipe } from "@/lib/plano";
import { formatarData, formatarDataHora, iniciais } from "@/lib/format";
import {
  PERIODOS_COM_HORARIO,
  ROTULOS_CARGO,
  ROTULOS_RESUMO,
  ROTULOS_PAPEL,
  type AcaoEquipe,
  type ConfiguracaoEscola,
  type DadosEscola,
  type FrequenciaResumo,
  type MembroEquipe,
  type PapelConta,
  type TipoCalendario,
} from "@/lib/types";

type Aba = "escola" | "turmas" | "calendario" | "avisos" | "envio" | "equipe" | "ano" | "plano";

const ABAS: { id: Aba; rotulo: string; icone: string }[] = [
  { id: "escola", rotulo: "Escola", icone: "building" },
  { id: "turmas", rotulo: "Turmas e horários", icone: "clock" },
  { id: "calendario", rotulo: "Calendário", icone: "calendar" },
  { id: "avisos", rotulo: "Regras e avisos", icone: "bell" },
  { id: "envio", rotulo: "Envio de avisos", icone: "send" },
  { id: "equipe", rotulo: "Equipe", icone: "users" },
  // Só a gestão (a aba some para a coordenação).
  { id: "ano", rotulo: "Ano letivo", icone: "calendar" },
  { id: "plano", rotulo: "Plano", icone: "shield" },
];

const DIAS_DA_SEMANA = ["", "seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/**
 * Escola: o que vale para toda a equipe. Os dados vêm do catálogo da
 * SEDUC; o horário de cada turma e a tolerância decidem o que é entrada
 * atrasada e saída antecipada; o calendário diz quando há aula; as regras
 * de aviso dizem quando a família é avisada; e a equipe é quem acessa.
 * Plano: o plano da escola e o pagamento.
 *
 * Toda a equipe vê; só a gestão altera (a API confere de novo). Com a
 * escola bloqueada (sem plano pago), só o Plano abre: os dados da escola
 * voltam quando ela pagar.
 */
export default function EscolaPage() {
  const { coordenacao, plano } = useAuth();
  const bloqueada = escolaBloqueada(plano);
  const [abaEscolhida, setAba] = useState<Aba>("escola");
  const aba: Aba = bloqueada ? "plano" : abaEscolhida;
  const [dados, setDados] = useState<DadosEscola | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ano, setAno] = useState<number | undefined>(undefined);

  useEffect(() => {
    const pedida = new URLSearchParams(window.location.search).get("aba");
    if (ABAS.some((item) => item.id === pedida)) setAba(pedida as Aba);
  }, []);

  const carregar = useCallback(async () => {
    if (bloqueada) return;
    const resposta = await Api.configuracaoEscola(ano);
    if (resposta.sucesso && resposta.dados) {
      setDados(resposta.dados);
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
  }, [ano, bloqueada]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function trocarAba(nova: Aba) {
    setAba(nova);
    window.history.replaceState(null, "", nova === "escola" ? "/escola" : `/escola?aba=${nova}`);
  }

  const podeEditar = dados?.pode_editar ?? coordenacao?.papel === "gestor";

  return (
    <>
      <Topbar
        titulo={dados?.escola.nome_escola ?? coordenacao?.nome_escola ?? "Escola"}
        subtitulo={
          bloqueada
            ? "Escolha o plano e faça o pagamento para liberar o BioFrequência de novo."
            : podeEditar
              ? "Horários, calendário, regras de aviso, equipe e plano da escola. Você faz parte da gestão."
              : "Horários, calendário, regras e plano da escola. Só a gestão altera."
        }
      />

      <div className="abas-conta" role="tablist" aria-label="Seções da escola">
        {ABAS.filter((item) => (bloqueada ? item.id === "plano" : item.id !== "ano" || podeEditar)).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={aba === item.id}
            className={`filter-pill${aba === item.id ? " active" : ""}`}
            onClick={() => trocarAba(item.id)}
          >
            <Icon name={item.icone} />
            {item.rotulo}
          </button>
        ))}
      </div>

      {aba === "plano" && (
        <div role="tabpanel" className="entrada-em-cascata" key="plano">
          <AbaPlano />
        </div>
      )}

      {aba !== "plano" && erro && <div className="error-block">{erro}</div>}
      {aba !== "plano" && !dados && !erro && <Esqueleto variante="cartoes" texto="Carregando a escola…" />}

      {aba !== "plano" && dados && (
        <div role="tabpanel" className="entrada-em-cascata" key={aba}>
          {aba === "escola" && <AbaDados dados={dados} podeEditar={podeEditar} aoMudar={carregar} />}
          {aba === "turmas" && <AbaTurmas dados={dados} podeEditar={podeEditar} aoMudar={carregar} />}
          {aba === "calendario" && <AbaCalendario dados={dados} podeEditar={podeEditar} aoMudar={carregar} trocarAno={setAno} />}
          {aba === "avisos" && <AbaAvisos dados={dados} podeEditar={podeEditar} aoMudar={carregar} />}
          {aba === "envio" && <AbaEnvioAutomatico irParaPlano={() => trocarAba("plano")} irParaContato={() => trocarAba("escola")} />}
          {aba === "equipe" && <AbaEquipe />}
          {aba === "ano" && podeEditar && <AbaAnoLetivo />}
        </div>
      )}
    </>
  );
}

function AbaDados({ dados, podeEditar, aoMudar }: { dados: DadosEscola; podeEditar: boolean; aoMudar: () => void }) {
  const e = dados.escola;
  const linhas: [string, string | number | null][] = [
    ["Nome oficial", e.nome_oficial],
    ["Código CIE (SEDUC)", e.codigo_cie],
    ["Código INEP", e.codigo_inep],
    ["Rede", e.rede],
    ["Diretoria de ensino", e.diretoria_ensino],
    ["Município", e.municipio],
    ["Endereço", [e.endereco, e.numero].filter(Boolean).join(", ") + (e.bairro ? ` - ${e.bairro}` : "")],
    ["CEP", e.cep ? `${e.cep.slice(0, 5)}-${e.cep.slice(5)}` : null],
  ];
  return (
    <>
    <div className="grid-2">
      <div className="panel">
        <div className="panel-head">
          <h2>Dados da escola</h2>
          <span className="panel-meta">{e.codigo_cie ? "Catálogo da Secretaria da Educação de SP" : "Escola fora do catálogo"}</span>
        </div>
        <dl className="lista-dados">
          {linhas
            .filter(([, valor]) => valor !== null && valor !== "")
            .map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
        </dl>
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Hoje</h2>
          <span className="panel-meta">{formatarData(dados.hoje.data)}</span>
        </div>
        <div className={`dia-hoje${dados.hoje.letivo ? " letivo" : ""}`}>
          <Icon name={dados.hoje.letivo ? "check" : "calendar"} />
          <div>
            <b>{dados.hoje.letivo ? "Dia de aula" : "Sem aula"}</b>
            <span>
              {dados.hoje.letivo
                ? dados.hoje.motivo ?? "Entradas atrasadas e saídas antecipadas podem ser registradas."
                : `Motivo: ${dados.hoje.motivo}. Nada pode ser registrado hoje.`}
            </span>
          </div>
        </div>
        <p className="results-caption">
          Tolerância de entrada: {dados.configuracao.tolerancia_minutos} min · aviso à família a partir de{" "}
          {dados.configuracao.limite_alerta_percentual}% dos dias de aula nos últimos {dados.configuracao.janela_alerta_dias} dias.
        </p>
      </div>
    </div>
    {/* key: depois de salvar, o formulário recomeça com o que a API gravou (e-mail em minúsculas).
        Sem "contato" na resposta, a API ainda não tem a migração 012: o painel não aparece. */}
    {dados.contato !== undefined && (
      <PainelContato key={dados.contato.atualizado_em ?? "sem-contato"} contato={dados.contato} podeEditar={podeEditar} aoMudar={aoMudar} />
    )}
    </>
  );
}

/** "11999991111" -> "(11) 99999-1111" (só para mostrar). */
function telefoneLegivel(digitos: string | null | undefined): string {
  const d = (digitos ?? "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos ?? "";
}

/**
 * Contato da escola com os responsáveis (migração 012): cada escola tem o
 * seu. Vai no fim das mensagens e, no e-mail, como endereço de resposta.
 * Toda a equipe vê; só a gestão altera.
 */
function PainelContato({
  contato,
  podeEditar,
  aoMudar,
}: {
  contato: DadosEscola["contato"];
  podeEditar: boolean;
  aoMudar: () => void;
}) {
  const { mostrarToast } = useToast();
  const [email, setEmail] = useState(contato?.email ?? "");
  const [telefone, setTelefone] = useState(telefoneLegivel(contato?.telefone));
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const mudou = email.trim() !== (contato?.email ?? "") || telefone.replace(/\D/g, "") !== (contato?.telefone ?? "");

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    const resposta = await Api.salvarContatoEscola(email.trim(), telefone.trim());
    setSalvando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      return;
    }
    setErro(null);
    mostrarToast(resposta.mensagem);
    aoMudar();
  }

  const vazio = !contato?.email && !contato?.telefone;
  // A API diz qual campo está errado na própria mensagem; só ele fica marcado.
  const emailInvalido = erro !== null && !/telefone/i.test(erro);
  const telefoneInvalido = erro !== null && !/e-mail/i.test(erro);
  return (
    <div className="panel painel-contato">
      <div className="panel-head">
        <h2>Contato com os responsáveis</h2>
        {!podeEditar && <span className="panel-meta">Só a gestão altera</span>}
        <p className="panel-desc">
          Os avisos saem pelo WhatsApp e pelo e-mail do BioFrequência. Este contato vai no fim das mensagens e o e-mail para respostas
          recebe o que a família responder ao e-mail do aviso. É só desta escola - as outras escolas têm o próprio contato.
        </p>
      </div>
      {podeEditar ? (
        <form onSubmit={salvar} noValidate>
          <div className="modal-field-row">
            <div className="modal-field">
              <label htmlFor="contato-email">E-mail para respostas</label>
              <input
                id="contato-email"
                type="email"
                autoComplete="email"
                placeholder="secretaria@escola.sp.gov.br"
                value={email}
                aria-invalid={emailInvalido}
                aria-describedby={emailInvalido ? "contato-erro" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErro(null);
                }}
              />
            </div>
            <div className="modal-field">
              <label htmlFor="contato-telefone">Telefone com DDD</label>
              <input
                id="contato-telefone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 3333-4444"
                value={telefone}
                aria-invalid={telefoneInvalido}
                aria-describedby={telefoneInvalido ? "contato-erro" : undefined}
                onChange={(e) => {
                  setTelefone(e.target.value);
                  setErro(null);
                }}
              />
            </div>
          </div>
          {erro && (
            <p className="field-error show" id="contato-erro" role="alert">
              {erro}
            </p>
          )}
          <div className="contato-rodape">
            {contato?.atualizado_em && (
              <span className="panel-meta">
                Atualizado em {formatarData(contato.atualizado_em)}
                {contato.atualizado_por ? ` por ${contato.atualizado_por}` : ""}
              </span>
            )}
            <button type="submit" className="btn btn-primary" disabled={salvando || !mudou} aria-busy={salvando}>
              {salvando ? "Salvando…" : "Salvar contato"}
            </button>
          </div>
        </form>
      ) : vazio ? (
        <p className="results-caption">A gestão ainda não cadastrou o contato da escola: as mensagens saem sem ele.</p>
      ) : (
        <dl className="lista-dados">
          <div>
            <dt>E-mail para respostas</dt>
            <dd>{contato?.email ?? "Não cadastrado"}</dd>
          </div>
          <div>
            <dt>Telefone</dt>
            <dd>{contato?.telefone ? telefoneLegivel(contato.telefone) : "Não cadastrado"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}

type TurmaDaEscola = DadosEscola["turmas"][number];

function AbaTurmas({ dados, podeEditar, aoMudar }: { dados: DadosEscola; podeEditar: boolean; aoMudar: () => void }) {
  const { mostrarToast } = useToast();
  // Migração 016: a turma encerrada sai da lista do dia a dia e fica em "Turmas encerradas".
  const ativas = dados.turmas.filter((turma) => turma.situacao_sala !== "encerrada");
  const encerradas = dados.turmas.filter((turma) => turma.situacao_sala === "encerrada");
  const listaTurmas = useListaParcial(ativas);
  const [editando, setEditando] = useState<number | null>(null);
  const [periodo, setPeriodo] = useState("Matutino");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [salvando, setSalvando] = useState(false);
  // comHistorico: a API recusou a exclusão (409) porque a turma já teve alunos ou registros.
  const [acao, setAcao] = useState<{ tipo: "encerrar" | "excluir"; turma: TurmaDaEscola; comHistorico?: boolean } | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [executando, setExecutando] = useState(false);

  const semHorario = ativas.filter((turma) => turma.horario_definido === false).length;

  function pedir(tipo: "encerrar" | "excluir", turma: TurmaDaEscola) {
    setErroAcao(null);
    setAcao({ tipo, turma });
  }

  async function executar() {
    if (!acao) return;
    setExecutando(true);
    const resposta = acao.tipo === "encerrar" ? await Api.encerrarTurma(acao.turma.id_sala) : await Api.excluirTurma(acao.turma.id_sala);
    setExecutando(false);
    if (!resposta.sucesso) {
      setErroAcao(resposta.mensagem);
      if (acao.tipo === "excluir" && resposta.status === 409) setAcao({ ...acao, comHistorico: true });
      return;
    }
    setAcao(null);
    mostrarToast(resposta.mensagem);
    aoMudar();
  }

  async function reabrir(idSala: number) {
    const resposta = await Api.encerrarTurma(idSala, true);
    mostrarToast(resposta.mensagem, !resposta.sucesso);
    if (resposta.sucesso) aoMudar();
  }

  function comecar(idSala: number) {
    const turma = dados.turmas.find((t) => t.id_sala === idSala);
    if (!turma) return;
    // Turma antiga ("Indefinido", sem horário): começa em branco, para a gestão escolher.
    const periodoValido = (PERIODOS_COM_HORARIO as readonly string[]).includes(turma.periodo_sala);
    const definido = turma.horario_definido !== false;
    setEditando(idSala);
    setPeriodo(periodoValido ? turma.periodo_sala : "");
    setInicio(definido ? turma.horario.inicio : "");
    setFim(definido ? turma.horario.fim : "");
  }

  async function salvar(idSala: number) {
    if (!periodo) {
      mostrarToast("Escolha o período da turma.", true);
      return;
    }
    if (!inicio || !fim) {
      mostrarToast("Informe o início e o fim da aula.", true);
      return;
    }
    if (fim <= inicio) {
      mostrarToast("O fim da aula precisa ser depois do início.", true);
      return;
    }
    setSalvando(true);
    const resposta = await Api.salvarTurma(idSala, { periodo_sala: periodo, horario_inicio: inicio, horario_fim: fim });
    setSalvando(false);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast("Horário da turma salvo.");
    setEditando(null);
    aoMudar();
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Turmas e horários</h2>
        <span className="panel-meta">Tolerância de entrada: {dados.configuracao.tolerancia_minutos} min</span>
      </div>
      <p className="results-caption">
        Entrada depois do início da aula mais a tolerância é <b>entrada atrasada</b>; saída antes do fim é <b>saída antecipada</b>.
        Fora desse horário, nada é registrado - por exemplo, um aluno da manhã não recebe entrada atrasada à tarde.
      </p>
      {semHorario > 0 && (
        <div className="aviso-dia" role="status">
          <Icon name="alert" />
          <span>
            {semHorario === 1 ? "1 turma antiga não tem horário definido e aceita" : `${semHorario} turmas antigas não têm horário definido e aceitam`}{" "}
            entrada atrasada e saída antecipada das 07:00 às 23:00.{" "}
            {podeEditar ? (
              <>
                Use <b>Definir horário</b> na turma.
              </>
            ) : (
              "Peça à gestão da escola para definir o período e o horário."
            )}
          </span>
        </div>
      )}
      {ativas.length === 0 ? (
        <div className="empty-state">
          <Icon name="users" />
          <p>Nenhuma turma ativa. Cadastre em Turmas e alunos.</p>
        </div>
      ) : (
        <table className="data-table tabela-cartoes">
          <thead>
            <tr>
              <th>Turma</th>
              <th>Período</th>
              <th>Horário</th>
              <th className="num">Alunos</th>
              {podeEditar && <th><span className="sr-only">Ações</span></th>}
            </tr>
          </thead>
          <tbody>
            {listaTurmas.visiveis.map((turma) =>
              editando === turma.id_sala ? (
                <tr key={turma.id_sala} className="linha-editando">
                  <td className="celula-titulo">{turma.nome_sala}</td>
                  <td data-label="Período">
                    <select
                      className="filter-select"
                      value={periodo}
                      aria-label="Período"
                      onChange={(e) => {
                        setPeriodo(e.target.value);
                        const padrao = dados.horario_padrao[e.target.value];
                        if (padrao) {
                          setInicio(padrao.inicio);
                          setFim(padrao.fim);
                        }
                      }}
                    >
                      {periodo === "" && (
                        <option value="" disabled>
                          Escolha
                        </option>
                      )}
                      {PERIODOS_COM_HORARIO.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td data-label="Horário">
                    <div className="horario-edicao">
                      <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} aria-label="Início da aula" />
                      <span>às</span>
                      <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} aria-label="Fim da aula" />
                    </div>
                  </td>
                  <td data-label="Alunos" className="num">{turma.total_alunos}</td>
                  <td className="acoes-linha celula-acoes">
                    <button type="button" className="btn btn-sm" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => salvar(turma.id_sala)} disabled={salvando}>
                      {salvando ? "Salvando…" : "Salvar"}
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={turma.id_sala}>
                  <td className="celula-titulo">{turma.nome_sala}</td>
                  <td data-label="Período">{turma.periodo_sala}</td>
                  <td data-label="Horário">
                    {turma.horario_definido === false ? (
                      <span className="badge badge--atencao">Sem horário definido</span>
                    ) : (
                      <>
                        {turma.horario.inicio} às {turma.horario.fim}
                        {!turma.horario_inicio && <span className="panel-meta"> (padrão do período)</span>}
                      </>
                    )}
                  </td>
                  <td data-label="Alunos" className="num">{turma.total_alunos}</td>
                  {podeEditar && (
                    <td className="celula-acoes acoes-turma">
                      <button type="button" className="btn btn-sm" onClick={() => comecar(turma.id_sala)}>
                        {turma.horario_definido === false ? "Definir horário" : "Mudar horário"}
                      </button>
                      {/* Sem alunos ativos: a turma que não vai mais ser usada é encerrada (a criada por engano, excluída). */}
                      {turma.total_alunos === 0 && (
                        <>
                          <button type="button" className="btn btn-sm" onClick={() => pedir("encerrar", turma)}>
                            Encerrar
                          </button>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => pedir("excluir", turma)}>
                            Excluir
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              )
            )}
          </tbody>
        </table>
      )}
      <MostrarMais lista={listaTurmas} nome="turmas" />

      {encerradas.length > 0 && (
        <div className="turmas-encerradas">
          <h3>Turmas encerradas ({encerradas.length})</h3>
          <p className="results-caption">Saíram das listas do dia a dia; o histórico delas continua guardado.</p>
          <ul>
            {encerradas.map((turma) => (
              <li key={turma.id_sala}>
                <span>
                  <b>{turma.nome_sala}</b>
                  <span className="panel-meta">
                    {" "}
                    · {turma.periodo_sala}
                    {turma.encerrada_em ? ` · encerrada em ${formatarData(turma.encerrada_em)}` : ""}
                  </span>
                </span>
                {podeEditar && (
                  <button type="button" className="btn btn-sm" onClick={() => reabrir(turma.id_sala)}>
                    <Icon name="refresh" /> Reabrir
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal
        titulo={acao ? `${acao.tipo === "encerrar" ? "Encerrar" : "Excluir"} a turma ${acao.turma.nome_sala}?` : ""}
        aberto={acao !== null}
        onFechar={() => setAcao(null)}
      >
        {acao?.tipo === "encerrar" ? (
          <p>
            A turma sai das listas do dia a dia (cadastro de alunos, filtros e fim do ano). O histórico dela continua guardado, e dá
            para reabrir quando precisar.
          </p>
        ) : (
          <p>
            Use só para uma turma criada <b>por engano</b>: ela some do sistema. A turma que já teve alunos ou registros não pode ser
            excluída - encerre-a.
          </p>
        )}
        {erroAcao && (
          <p className="field-error show" role="alert">
            {erroAcao}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setAcao(null)} disabled={executando}>
            Voltar
          </button>
          {acao?.tipo === "excluir" && acao.comHistorico ? (
            <button type="button" className="btn btn-primary" onClick={() => pedir("encerrar", acao.turma)}>
              Encerrar a turma
            </button>
          ) : (
            <button
              type="button"
              className={acao?.tipo === "excluir" ? "btn btn-danger" : "btn btn-primary"}
              onClick={executar}
              disabled={executando}
              aria-busy={executando}
            >
              {executando ? "Aguarde…" : acao?.tipo === "excluir" ? "Excluir" : "Encerrar"}
            </button>
          )}
        </div>
      </Modal>
    </div>
  );
}

function AbaCalendario({
  dados,
  podeEditar,
  aoMudar,
  trocarAno,
}: {
  dados: DadosEscola;
  podeEditar: boolean;
  aoMudar: () => void;
  trocarAno: (ano: number) => void;
}) {
  const { mostrarToast } = useToast();
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [tipo, setTipo] = useState<TipoCalendario>("sem_aula");
  const [descricao, setDescricao] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function adicionar(evento: FormEvent) {
    evento.preventDefault();
    if (!inicio || !descricao.trim()) {
      mostrarToast("Informe a data e a descrição.", true);
      return;
    }
    setSalvando(true);
    const resposta = await Api.adicionarCalendario(inicio, fim || inicio, tipo, descricao.trim());
    setSalvando(false);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast(resposta.mensagem);
    setInicio("");
    setFim("");
    setDescricao("");
    aoMudar();
  }

  async function remover(id: number) {
    if (!confirm("Tirar este período do calendário?")) return;
    const resposta = await Api.removerCalendario(id);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast("Período removido.");
    aoMudar();
  }

  return (
    <div className="grid-2">
      <div className="panel">
        <div className="panel-head">
          <h2>Dias próprios da escola</h2>
          <div className="seletor-ano">
            <button type="button" className="icon-btn" aria-label="Ano anterior" onClick={() => trocarAno(dados.ano - 1)}>
              <Icon name="chevronLeft" />
            </button>
            <b>{dados.ano}</b>
            <button type="button" className="icon-btn" aria-label="Próximo ano" onClick={() => trocarAno(dados.ano + 1)}>
              <Icon name="chevronRight" />
            </button>
          </div>
        </div>
        <p className="results-caption">
          Recesso, férias, feriado municipal e conselho de classe são <b>dias sem aula</b>: ninguém registra entrada atrasada e
          eles não contam nas porcentagens. Sábado letivo e reposição são <b>aulas extras</b>.
        </p>
        {podeEditar && (
          <form className="form-calendario" onSubmit={adicionar}>
            <div className="modal-field-row">
              <div className="modal-field">
                <label htmlFor="inicioCalendario">De</label>
                <input id="inicioCalendario" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} required />
              </div>
              <div className="modal-field">
                <label htmlFor="fimCalendario">Até (opcional)</label>
                <input id="fimCalendario" type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} />
              </div>
            </div>
            <div className="modal-field-row">
              <div className="modal-field">
                <label htmlFor="tipoCalendario">Tipo</label>
                <select id="tipoCalendario" value={tipo} onChange={(e) => setTipo(e.target.value as TipoCalendario)}>
                  <option value="sem_aula">Sem aula</option>
                  <option value="aula_extra">Aula extra (dia letivo)</option>
                </select>
              </div>
              <div className="modal-field">
                <label htmlFor="descricaoCalendario">Descrição</label>
                <input
                  id="descricaoCalendario"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder={tipo === "sem_aula" ? "Ex.: Recesso escolar" : "Ex.: Sábado letivo"}
                  maxLength={100}
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={salvando}>
              <Icon name="plus" /> {salvando ? "Salvando…" : "Adicionar ao calendário"}
            </button>
          </form>
        )}
        {dados.calendario.length === 0 ? (
          <p className="results-caption">Nenhum dia próprio cadastrado em {dados.ano}.</p>
        ) : (
          <ul className="lista-calendario">
            {dados.calendario.map((item) => (
              <li key={item.id_calendario} className={item.tipo === "sem_aula" ? "sem-aula" : "aula-extra"}>
                <span className="lista-calendario-data">
                  {formatarData(item.data_inicio)}
                  {item.data_fim !== item.data_inicio && ` a ${formatarData(item.data_fim)}`}
                </span>
                <span>
                  <b>{item.descricao}</b>
                  <span className="panel-meta">{item.tipo === "sem_aula" ? "Sem aula" : "Aula extra"}</span>
                </span>
                {podeEditar && (
                  <button type="button" className="btn btn-sm btn-danger" aria-label={`Remover ${item.descricao}`} onClick={() => remover(item.id_calendario)}>
                    <Icon name="trash" />
                    Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Feriados de {dados.ano}</h2>
          <span className="panel-meta">Entram sozinhos</span>
        </div>
        <p className="results-caption">Feriados nacionais, o de São Paulo (9 de julho), Carnaval e Corpus Christi.</p>
        <ul className="lista-feriados">
          {dados.feriados.map((f) => (
            <li key={f.data} className={f.dia_da_semana >= 6 ? "fim-de-semana" : ""}>
              <span className="lista-calendario-data">
                {formatarData(f.data)} <span className="panel-meta">{DIAS_DA_SEMANA[f.dia_da_semana]}</span>
              </span>
              <span>{f.nome}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function AbaAvisos({ dados, podeEditar, aoMudar }: { dados: DadosEscola; podeEditar: boolean; aoMudar: () => void }) {
  const { mostrarToast } = useToast();
  const [config, setConfig] = useState<ConfiguracaoEscola>(dados.configuracao);
  const [salvando, setSalvando] = useState(false);
  const faixa = (campo: keyof ConfiguracaoEscola) => dados.faixas[campo] ?? [0, 100];

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    const resposta = await Api.salvarConfiguracaoEscola(config);
    setSalvando(false);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast("Regras da escola salvas.");
    aoMudar();
  }

  const numero = (campo: keyof ConfiguracaoEscola, rotulo: string, unidade: string, ajuda: string) => (
    <div className="campo-regra">
      <label htmlFor={`regra-${campo}`}>{rotulo}</label>
      <div className="campo-regra-entrada">
        <input
          id={`regra-${campo}`}
          type="number"
          min={faixa(campo)[0]}
          max={faixa(campo)[1]}
          value={config[campo] as number}
          disabled={!podeEditar}
          onChange={(e) => setConfig({ ...config, [campo]: Number(e.target.value) })}
        />
        <span>{unidade}</span>
      </div>
      <p className="results-caption">{ajuda}</p>
    </div>
  );

  const opcao = (
    campo: "aviso_entrada_atrasada" | "aviso_saida_antecipada" | "aviso_limite_atrasos" | "aviso_limite_saidas" | "atraso_pela_presenca",
    rotulo: string,
    ajuda: string
  ) => (
    <div className="linha-opcao">
      <div>
        <b>{rotulo}</b>
        <p className="results-caption">{ajuda}</p>
      </div>
      <Interruptor ligado={config[campo]} rotulo={rotulo} desabilitado={!podeEditar} onMudar={(ligado) => setConfig({ ...config, [campo]: ligado })} />
    </div>
  );

  return (
    <form className="panel" onSubmit={salvar}>
      <div className="panel-head">
        <h2>Regras e avisos</h2>
        {!podeEditar && <span className="panel-meta">Só a gestão altera</span>}
      </div>
      <div className="grade-regras">
        {numero("tolerancia_minutos", "Tolerância de entrada", "minutos", "Chegar até esse tempo depois do início da aula não é entrada atrasada.")}
        {numero(
          "limite_alerta_percentual",
          "Limite para avisar a família",
          "% dos dias de aula",
          "Ao passar disso, o aluno entra em alerta (média) e os responsáveis são avisados."
        )}
        {numero(
          "minimo_ocorrencias_alerta",
          "Mínimo de ocorrências",
          "registros",
          "Evita alerta por 1 atraso em 2 dias de aula (seria \"50%\")."
        )}
        {numero("janela_alerta_dias", "Período analisado", "últimos dias", "As porcentagens olham os dias de aula desse período.")}
        {numero("intervalo_aviso_dias", "Intervalo entre avisos", "dias", "Se a situação continuar, a família é avisada de novo só depois disso.")}
      </div>
      <h3 className="titulo-grupo-opcoes">Avisos automáticos aos responsáveis</h3>
      <p className="results-caption">
        Pelo canal de cada responsável (WhatsApp, e-mail ou os dois). Sem o envio automático configurado, a mensagem fica em
        Notificações com o link pronto. Para mandar uma mensagem sua, use Notificações &gt; Enviar mensagem.
      </p>
      {opcao("aviso_entrada_atrasada", "A cada entrada atrasada", "Uma mensagem com a data, o horário e o motivo, se houver.")}
      {opcao("aviso_saida_antecipada", "A cada saída antecipada", "Uma mensagem com a data, o horário, o motivo e quem buscou o aluno.")}
      {opcao(
        "aviso_limite_atrasos",
        "Ao passar do limite de entradas atrasadas",
        "Uma mensagem quando o aluno passa do limite da escola; outra só depois do intervalo entre avisos, se continuar."
      )}
      {opcao(
        "aviso_limite_saidas",
        "Ao passar do limite de saídas antecipadas",
        "O mesmo aviso, para as saídas antecipadas."
      )}
      <div className="linha-opcao">
        <div>
          <label htmlFor="resumoPeriodico">
            <b>Resumo às famílias</b>
          </label>
          <p className="results-caption">
            Cada responsável recebe quantas entradas atrasadas e saídas antecipadas o aluno teve no período. Quem não teve
            nenhuma não recebe nada.
          </p>
        </div>
        <select
          id="resumoPeriodico"
          className="filter-select"
          value={config.resumo_periodico ?? "semanal"}
          disabled={!podeEditar}
          onChange={(e) => setConfig({ ...config, resumo_periodico: e.target.value as FrequenciaResumo })}
        >
          {(Object.keys(ROTULOS_RESUMO) as FrequenciaResumo[]).map((valor) => (
            <option key={valor} value={valor}>
              {ROTULOS_RESUMO[valor]}
            </option>
          ))}
        </select>
      </div>
      <h3 className="titulo-grupo-opcoes">Presença pelo app</h3>
      {opcao(
        "atraso_pela_presenca",
        "Presença do app depois da tolerância vira entrada atrasada",
        "O aluno passa pela biometria do tablet ao chegar e, se já passou do horário, o atraso fica registrado sozinho."
      )}
      {podeEditar && (
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setConfig(dados.padroes)}>
            Voltar ao padrão
          </button>
          <button type="submit" className="btn btn-primary" disabled={salvando} aria-busy={salvando}>
            {salvando ? "Salvando…" : "Salvar regras"}
          </button>
        </div>
      )}
    </form>
  );
}

const ROTULOS_SITUACAO: Record<string, string> = {
  pendente: "Aguardando aprovação",
  ativo: "Ativa",
  recusado: "Recusada",
  desativado: "Desativada",
};

function AbaEquipe() {
  const { mostrarToast } = useToast();
  const { plano } = useAuth();
  // A mensagem do 409 "limite_de_contas" fica na tela até a próxima ação.
  const [avisoDeLimite, setAvisoDeLimite] = useState<string | null>(null);
  const [equipe, setEquipe] = useState<MembroEquipe[]>([]);
  const [podeEditar, setPodeEditar] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [acao, setAcao] = useState<number | null>(null);
  const [aprovando, setAprovando] = useState<MembroEquipe | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.equipe();
    if (resposta.sucesso && resposta.dados) {
      setEquipe(resposta.dados.equipe);
      setPodeEditar(resposta.dados.pode_editar);
    } else {
      mostrarToast(resposta.mensagem, true);
    }
    setCarregando(false);
  }, [mostrarToast]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function aplicar(membro: MembroEquipe, nova: AcaoEquipe) {
    const textos: Record<AcaoEquipe, string> = {
      aprovar: `Aprovar o acesso de ${membro.nome_coordenacao}?`,
      recusar: `Recusar o acesso de ${membro.nome_coordenacao}?`,
      desativar: `Desativar a conta de ${membro.nome_coordenacao}? Ela sai na hora de todos os aparelhos.`,
      reativar: `Reativar a conta de ${membro.nome_coordenacao}?`,
      tornar_gestor: `Tornar ${membro.nome_coordenacao} gestor(a) da escola? A gestão altera horários, calendário, regras e equipe.`,
      tornar_coordenador: `Tirar ${membro.nome_coordenacao} da gestão?`,
    };
    if (!confirm(textos[nova])) return;
    setAcao(membro.id_coordenacao);
    const resposta = await Api.atualizarMembro(membro.id_coordenacao, nova);
    setAcao(null);
    setAvisoDeLimite(limiteDeContas(resposta) ? resposta.mensagem : null);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast("Equipe atualizada.");
    carregar();
  }

  /** Aprovação com a permissão escolhida no modal (cargo e permissão são coisas diferentes). */
  async function aprovar(membro: MembroEquipe, papel: PapelConta) {
    setAcao(membro.id_coordenacao);
    const resposta = await Api.atualizarMembro(membro.id_coordenacao, "aprovar", papel);
    setAcao(null);
    const limite = limiteDeContas(resposta);
    setAvisoDeLimite(limite ? resposta.mensagem : null);
    if (!resposta.sucesso) {
      if (limite) setAprovando(null);
      mostrarToast(resposta.mensagem, true);
      return;
    }
    setAprovando(null);
    mostrarToast(`Acesso aprovado como ${ROTULOS_PAPEL[resposta.dados?.papel ?? papel]}: a pessoa recebe um e-mail e já pode entrar.`);
    carregar();
  }

  const ativos = equipe.filter((membro) => membro.situacao === "ativo").length;

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Equipe da escola</h2>
        <span className="panel-meta">Quem se cadastra nesta escola aguarda a aprovação da gestão</span>
      </div>
      {!carregando && textoDoUsoDaEquipe(ativos, plano?.limite_contas) && (
        <p className="results-caption">{textoDoUsoDaEquipe(ativos, plano?.limite_contas)}.</p>
      )}
      {avisoDeLimite && (
        <div className="aviso-plano aviso-plano--atencao" role="alert">
          <Icon name="info" />
          <span>{avisoDeLimite}</span>
        </div>
      )}
      {carregando ? (
        <Esqueleto variante="lista" texto="Carregando a equipe…" />
      ) : (
        <ul className="lista-equipe">
          {equipe.map((membro) => (
            <li key={membro.id_coordenacao} className={`membro membro--${membro.situacao}`}>
              <div className="avatar">{iniciais(membro.nome_coordenacao)}</div>
              <div className="membro-dados">
                <b>
                  {membro.nome_coordenacao}
                  {membro.voce && <span className="panel-meta"> (você)</span>}
                </b>
                <span className="panel-meta">
                  {membro.email_coordenacao && `${membro.email_coordenacao} · `}
                  {membro.cargo && `${ROTULOS_CARGO[membro.cargo]} · `}
                  {/* Pendente: a permissão ainda vai ser escolhida por quem aprova. */}
                  {membro.situacao !== "pendente" && `${ROTULOS_PAPEL[membro.papel]} · `}
                  {ROTULOS_SITUACAO[membro.situacao]}
                  {membro.criado_em && membro.situacao === "pendente" && ` · pediu em ${formatarDataHora(membro.criado_em)}`}
                </span>
                {membro.situacao === "pendente" && membro.email_verificado === false && (
                  <span className="selo-email">Ainda não abriu o link do e-mail: a aprovação fica liberada depois.</span>
                )}
              </div>
              {podeEditar && !membro.voce && (
                <div className="acoes-linha">
                  {membro.situacao === "pendente" && (
                    <>
                      <button type="button" className="btn btn-sm" onClick={() => aplicar(membro, "recusar")} disabled={acao !== null}>
                        Recusar
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setAprovando(membro)}
                        disabled={acao !== null || membro.email_verificado === false}
                        title={membro.email_verificado === false ? "A pessoa ainda não confirmou o e-mail" : undefined}
                      >
                        Aprovar
                      </button>
                    </>
                  )}
                  {membro.situacao === "ativo" && membro.papel === "coordenador" && (
                    <button type="button" className="btn btn-sm" onClick={() => aplicar(membro, "tornar_gestor")} disabled={acao !== null}>
                      Tornar gestão
                    </button>
                  )}
                  {membro.situacao === "ativo" && membro.papel === "gestor" && (
                    <button type="button" className="btn btn-sm" onClick={() => aplicar(membro, "tornar_coordenador")} disabled={acao !== null}>
                      Tirar da gestão
                    </button>
                  )}
                  {membro.situacao === "ativo" && (
                    <button type="button" className="btn btn-sm" onClick={() => aplicar(membro, "desativar")} disabled={acao !== null}>
                      Desativar
                    </button>
                  )}
                  {(membro.situacao === "desativado" || membro.situacao === "recusado") && (
                    <button type="button" className="btn btn-sm" onClick={() => aplicar(membro, "reativar")} disabled={acao !== null}>
                      Reativar
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <ModalAprovacao
        key={aprovando?.id_coordenacao ?? "nenhum"}
        pedido={aprovando && { nome: aprovando.nome_coordenacao, cargo: aprovando.cargo }}
        onFechar={() => setAprovando(null)}
        onAprovar={(papel) => (aprovando ? aprovar(aprovando, papel) : Promise.resolve())}
      />
    </div>
  );
}
