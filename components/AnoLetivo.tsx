"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Api } from "@/lib/api";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { Paginacao } from "./Paginacao";
import { Esqueleto } from "./Esqueleto";
import { useToast } from "./Toast";
import { formatarData, plural, nomeDeExibicao } from "@/lib/format";
import {
  opcoesDeDestino,
  pedidoDoEncerramento,
  resumoDoEncerramento,
  turmasSemDestino,
  valorInicialDaTurma,
  type ValorDestino,
} from "@/lib/anoLetivo";
import { ROTULOS_SITUACAO_ALUNO, type DadosAnoLetivo, type ListaExAlunos, type TurmaDoAnoLetivo } from "@/lib/types";

/**
 * Escola > Ano letivo (só a gestão). No fim do ano, para cada turma: os
 * alunos passam para outra turma, concluíram (saem da escola) ou ficam. A
 * tela já vem com uma sugestão (a série seguinte com a mesma letra, ou
 * "concluíram" na última série), mas nada acontece sem a gestão conferir
 * e confirmar. Os selects só oferecem destinos na ordem das séries (a
 * mesma regra da API, em lib/anoLetivo.ts): quem passou vai para a série
 * seguinte, quem repetiu fica na mesma série. Dá para abrir a turma e mudar um aluno só (quem repetiu,
 * quem foi transferido, quem deixou a escola). Quem sai some das listas e
 * do app, com o histórico guardado, e a biometria dele é apagada. Embaixo,
 * quem já saiu.
 */
export function AbaAnoLetivo() {
  const { mostrarToast } = useToast();
  const [dados, setDados] = useState<DadosAnoLetivo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [destinos, setDestinos] = useState<Record<number, ValorDestino>>({});
  const [excecoes, setExcecoes] = useState<Record<number, ValorDestino>>({});
  const [encerrarVazias, setEncerrarVazias] = useState(false);
  const [aberta, setAberta] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [versaoExAlunos, setVersaoExAlunos] = useState(0);

  const carregar = useCallback(async () => {
    const resposta = await Api.anoLetivo();
    if (resposta.sucesso && resposta.dados) {
      const novos = resposta.dados;
      setDados(novos);
      // Começa com a sugestão de cada turma: a gestão confere e muda o que precisar.
      setDestinos(Object.fromEntries(novos.turmas.map((turma) => [turma.id_sala, valorInicialDaTurma(turma, novos.turmas)])));
      setExcecoes({});
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const turmas = useMemo(() => dados?.turmas ?? [], [dados]);
  const resumo = useMemo(() => resumoDoEncerramento(turmas, destinos, excecoes), [turmas, destinos, excecoes]);
  const algoMuda = resumo.movidos + resumo.saem + resumo.repetem > 0;
  const semDestino = useMemo(() => turmasSemDestino(turmas, destinos, excecoes), [turmas, destinos, excecoes]);

  // A API só encerra o próprio ano (ano_a_encerrar): o ano novo é sempre o seguinte.
  const anoAEncerrar = dados?.ano_a_encerrar;
  const encerrado = dados?.ano_letivo_encerrado;
  const jaEncerrado = encerrado != null && anoAEncerrar != null && encerrado >= anoAEncerrar;

  async function encerrar() {
    setEnviando(true);
    const resposta = await Api.encerrarAnoLetivo(pedidoDoEncerramento(turmas, destinos, excecoes, dados?.ano_novo, encerrarVazias));
    setEnviando(false);
    setConfirmando(false);
    if (!resposta.sucesso) {
      mostrarToast(resposta.mensagem, true);
      return;
    }
    mostrarToast(resposta.mensagem || "Ano letivo encerrado.");
    setAberta(null);
    setEncerrarVazias(false);
    setVersaoExAlunos((v) => v + 1);
    carregar();
  }

  if (erro) return <div className="error-block">{erro}</div>;
  if (!dados) return <Esqueleto variante="cartoes" texto="Carregando as turmas…" />;

  const titulo = anoAEncerrar ? `Encerrar o ano letivo de ${anoAEncerrar}` : "Encerrar o ano letivo";

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <h2>{titulo}</h2>
          <span className="panel-meta">Só a gestão</span>
        </div>
        {jaEncerrado ? (
          <div className="aviso-saiu" role="status">
            <Icon name="check" />
            <span>
              O ano letivo de <b>{dados.ano_letivo_encerrado}</b> já foi encerrado: os alunos estão no ano de{" "}
              {(dados.ano_letivo_encerrado ?? 0) + 1}. Para corrigir um aluno, use a ficha dele.
            </span>
          </div>
        ) : (
          <>
            <p className="results-caption">
              A tela já vem com uma sugestão para cada turma - confira antes de confirmar. Quem sai (concluiu, foi transferido ou
              deixou a escola) some das listas, do app e dos alertas, mas o histórico fica guardado e a ficha continua aberta. A
              biometria de quem sai é apagada. Abra a turma para mudar um aluno só.
            </p>
            {turmas.length === 0 ? (
              <p className="results-caption">A escola não tem turmas ativas.</p>
            ) : (
              <ul className="lista-ano-letivo">
                {turmas.map((turma) => (
                  <TurmaNoEncerramento
                    key={turma.id_sala}
                    turma={turma}
                    turmas={turmas}
                    valor={destinos[turma.id_sala] ?? ""}
                    excecoes={excecoes}
                    aberta={aberta === turma.id_sala}
                    onAbrir={() => setAberta(aberta === turma.id_sala ? null : turma.id_sala)}
                    onDestino={(valor) => setDestinos({ ...destinos, [turma.id_sala]: valor })}
                    onExcecao={(idAluno, valor) => setExcecoes({ ...excecoes, [idAluno]: valor })}
                  />
                ))}
              </ul>
            )}
            {resumo.turmasVazias.length > 0 && (
              <label className="ano-letivo-vazias">
                <input type="checkbox" checked={encerrarVazias} onChange={(e) => setEncerrarVazias(e.target.checked)} />
                <span>
                  Encerrar as turmas que ficam sem alunos: <b>{resumo.turmasVazias.join(", ")}</b>
                  <span className="panel-meta">
                    {" "}
                    Deixe desmarcado se elas vão receber alunos novos no ano que vem (como a turma da série inicial).
                  </span>
                </span>
              </label>
            )}
            <div className="modal-actions">
              <span className="panel-meta" aria-live="polite">
                {semDestino.length > 0
                  ? `Escolha o destino de: ${semDestino.join(", ")}.`
                  : algoMuda
                    ? frasesDoResumo(resumo).join(" · ")
                    : "Nada muda ainda."}
              </span>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!algoMuda || semDestino.length > 0}
                onClick={() => setConfirmando(true)}
              >
                <Icon name="check" />
                Encerrar o ano letivo
              </button>
            </div>
          </>
        )}
      </div>

      <ExAlunos versao={versaoExAlunos} />

      <Modal titulo={`${titulo}?`} aberto={confirmando} onFechar={() => setConfirmando(false)}>
        <ul className="ano-letivo-confirmacao">
          {frasesDoResumo(resumo).map((frase) => (
            <li key={frase}>{frase}</li>
          ))}
          {encerrarVazias && resumo.turmasVazias.length > 0 && <li>Turmas encerradas: {resumo.turmasVazias.join(", ")}</li>}
        </ul>
        <p className="results-caption">
          A biometria de quem sai é apagada; o histórico de todos continua guardado. Se alguém sair por engano, dá para trazer de volta
          na ficha do aluno. O mesmo ano não pode ser encerrado duas vezes.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setConfirmando(false)}>
            Voltar
          </button>
          <button type="button" className="btn btn-primary" onClick={encerrar} disabled={enviando} aria-busy={enviando}>
            {enviando ? "Encerrando…" : "Encerrar"}
          </button>
        </div>
      </Modal>
    </>
  );
}

/** "3 alunos mudam de turma", "1 repete o ano", "2 saem da escola": só o que acontece. */
function frasesDoResumo(resumo: ReturnType<typeof resumoDoEncerramento>): string[] {
  const frases: string[] = [];
  if (resumo.movidos > 0) frases.push(`${plural(resumo.movidos, "aluno muda", "alunos mudam")} de turma`);
  if (resumo.repetem > 0) frases.push(`${plural(resumo.repetem, "aluno repete", "alunos repetem")} o ano`);
  if (resumo.saem > 0) frases.push(`${plural(resumo.saem, "aluno sai", "alunos saem")} da escola`);
  return frases;
}

function TurmaNoEncerramento({
  turma,
  turmas,
  valor,
  excecoes,
  aberta,
  onAbrir,
  onDestino,
  onExcecao,
}: {
  turma: TurmaDoAnoLetivo;
  turmas: TurmaDoAnoLetivo[];
  valor: ValorDestino;
  excecoes: Record<number, ValorDestino>;
  aberta: boolean;
  onAbrir: () => void;
  onDestino: (valor: ValorDestino) => void;
  onExcecao: (idAluno: number, valor: ValorDestino) => void;
}) {
  const idSelect = `destino-turma-${turma.id_sala}`;
  const passou = opcoesDeDestino(turma, turmas);
  const repetiu = opcoesDeDestino(turma, turmas, true);
  return (
    <li>
      <div className="ano-letivo-turma">
        <button
          type="button"
          className="btn btn-text btn-sm btn-recolher"
          aria-expanded={aberta}
          onClick={onAbrir}
          disabled={turma.alunos.length === 0}
        >
          <Icon name="chevronDown" />
          <b>{turma.nome_sala}</b>
          <span className="panel-meta">{plural(turma.alunos.length, "aluno", "alunos")}</span>
        </button>
        <label htmlFor={idSelect} className="sr-only">
          O que acontece com a turma {turma.nome_sala}
        </label>
        <select
          id={idSelect}
          className="filter-select"
          value={valor}
          disabled={turma.alunos.length === 0}
          onChange={(e) => onDestino(e.target.value)}
        >
          {valor === "" && <option value="">Escolha o destino</option>}
          {passou.manter && <option value="manter">Ficam na turma</option>}
          {passou.turmas.map((outra) => (
            <option key={outra.id_sala} value={`turma-${outra.id_sala}`}>
              Passam para {outra.nome_sala}
            </option>
          ))}
          {passou.concluiu && <option value="concluiu">Concluíram (saem da escola)</option>}
        </select>
      </div>
      {turma.alunos.length > 0 && turma.sugestao && passou.serieLida && (
        <p className="panel-meta ano-letivo-sugestao">Sugestão: {turma.sugestao.motivo}</p>
      )}
      {turma.alunos.length > 0 && passou.aviso && <p className="panel-meta ano-letivo-sugestao">{passou.aviso}</p>}
      {aberta && (
        <ul className="ano-letivo-alunos">
          {turma.alunos.map((aluno) => {
            const idAluno = `destino-aluno-${aluno.id_aluno}`;
            return (
              <li key={aluno.id_aluno}>
                <label htmlFor={idAluno}>{nomeDeExibicao(aluno.nome_aluno)}</label>
                <select
                  id={idAluno}
                  className="filter-select"
                  value={excecoes[aluno.id_aluno] ?? ""}
                  onChange={(e) => onExcecao(aluno.id_aluno, e.target.value)}
                >
                  <option value="">Segue a turma</option>
                  {(passou.turmas.length > 0 || passou.concluiu) && (
                    <optgroup label="Passou de ano">
                      {passou.turmas.map((outra) => (
                        <option key={outra.id_sala} value={`turma-${outra.id_sala}`}>
                          Passou: vai para {outra.nome_sala}
                        </option>
                      ))}
                      {passou.concluiu && <option value="concluiu">Concluiu (sai da escola)</option>}
                    </optgroup>
                  )}
                  <optgroup label="Repetiu o ano">
                    <option value="repete">Repetiu: fica na turma</option>
                    {repetiu.turmas.map((outra) => (
                      <option key={outra.id_sala} value={`repete-turma-${outra.id_sala}`}>
                        Repetiu: vai para {outra.nome_sala}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Sai da escola">
                    <option value="transferido">Transferido(a)</option>
                    <option value="abandonou">Deixou a escola</option>
                  </optgroup>
                </select>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/** Quem já saiu da escola, com busca e páginas; cada nome abre a ficha. */
function ExAlunos({ versao }: { versao: number }) {
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState<ListaExAlunos | null>(null);

  useEffect(() => {
    let valida = true;
    const espera = setTimeout(async () => {
      const resposta = await Api.exAlunos(pagina, busca.trim());
      if (valida && resposta.sucesso && resposta.dados) setLista(resposta.dados);
    }, 250);
    return () => {
      valida = false;
      clearTimeout(espera);
    };
  }, [pagina, busca, versao]);

  return (
    <div className="panel panel-tabela">
      <div className="panel-head">
        <h2>Quem saiu da escola ({lista?.total_registros ?? 0})</h2>
        <input
          type="search"
          className="filter-select"
          placeholder="Buscar pelo nome"
          aria-label="Buscar quem saiu pelo nome"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setPagina(1);
          }}
        />
      </div>
      {!lista || lista.alunos.length === 0 ? (
        <p className="results-caption" style={{ padding: "0 20px 20px" }}>
          {busca ? "Ninguém com esse nome saiu da escola." : "Ninguém saiu da escola ainda."}
        </p>
      ) : (
        <>
          <table className="data-table tabela-cartoes">
            <thead>
              <tr>
                <th>Aluno</th>
                <th>Última turma</th>
                <th>Situação</th>
                <th>Saiu em</th>
              </tr>
            </thead>
            <tbody>
              {lista.alunos.map((aluno) => (
                <tr key={aluno.id_aluno}>
                  <td className="celula-titulo">
                    <Link href={`/turmas/${aluno.id_aluno}`} className="link-aluno">
                      {nomeDeExibicao(aluno.nome_aluno)}
                    </Link>
                  </td>
                  <td data-label="Última turma">{aluno.turma ?? "-"}</td>
                  <td data-label="Situação">{ROTULOS_SITUACAO_ALUNO[aluno.situacao] ?? aluno.situacao}</td>
                  <td data-label="Saiu em">{aluno.saiu_em ? formatarData(aluno.saiu_em) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paginacao pagina={lista.pagina_atual} totalPaginas={lista.total_paginas} onMudar={setPagina} />
        </>
      )}
    </div>
  );
}
