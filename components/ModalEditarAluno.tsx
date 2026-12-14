"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { nomeDeExibicao } from "@/lib/format";
import { Modal } from "./Modal";
import type { Sala } from "@/lib/types";

export interface AlunoParaEditar {
  id_aluno: number;
  nome_aluno: string;
  id_sala: number | null;
  dta_nasc_aluno: string | null;
  genero_aluno: string | null;
}

const GENEROS = [
  { valor: "Feminino", rotulo: "Feminino" },
  { valor: "Masculino", rotulo: "Masculino" },
  { valor: "Indefinido", rotulo: "Não informado" },
];

/**
 * "Editar cadastro" na ficha do aluno: nome (em maiúsculas, como fica
 * salvo), turma (só as ativas), nascimento e gênero. Trocar a turma é um
 * remanejamento: os registros antigos continuam com a turma em que
 * aconteceram. A gestão também exclui o cadastro feito por engano - só
 * sem histórico; com histórico, a API explica e a saída é "Retirar da
 * escola", que guarda tudo.
 */
export function ModalEditarAluno({
  aluno,
  podeExcluir,
  onFechar,
  onSalvo,
  onExcluido,
  onRetirar,
}: {
  aluno: AlunoParaEditar | null;
  podeExcluir: boolean;
  onFechar: () => void;
  onSalvo: (mensagem: string) => void;
  onExcluido: (mensagem: string) => void;
  onRetirar: () => void;
}) {
  const [nome, setNome] = useState("");
  const [idSala, setIdSala] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [genero, setGenero] = useState("Indefinido");
  const [turmas, setTurmas] = useState<Sala[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState<"perguntar" | "enviando" | "com-historico" | null>(null);

  useEffect(() => {
    if (!aluno) return;
    setNome(aluno.nome_aluno);
    setIdSala(aluno.id_sala ? String(aluno.id_sala) : "");
    setNascimento(aluno.dta_nasc_aluno ?? "");
    setGenero(aluno.genero_aluno ?? "Indefinido");
    setErro(null);
    setExcluindo(null);
    let valido = true;
    Api.listarSalas().then((resposta) => {
      if (valido && resposta.sucesso && resposta.dados) setTurmas(resposta.dados);
    });
    return () => {
      valido = false;
    };
  }, [aluno]);

  if (!aluno) return null;

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!aluno) return;
    const mudancas: Parameters<typeof Api.atualizarAluno>[1] = {};
    const nomeSalvo = nome.trim().toLocaleUpperCase("pt-BR");
    if (nomeSalvo !== aluno.nome_aluno) mudancas.nome_aluno = nomeSalvo;
    if (idSala && Number(idSala) !== aluno.id_sala) mudancas.id_sala = Number(idSala);
    if ((nascimento || null) !== (aluno.dta_nasc_aluno ?? null)) mudancas.dta_nasc_aluno = nascimento || null;
    if (genero !== (aluno.genero_aluno ?? "Indefinido")) mudancas.genero_aluno = genero;
    if (Object.keys(mudancas).length === 0) {
      onFechar();
      return;
    }
    if (mudancas.nome_aluno !== undefined && !mudancas.nome_aluno) {
      setErro("Informe o nome do aluno.");
      return;
    }
    setSalvando(true);
    const resposta = await Api.atualizarAluno(aluno.id_aluno, mudancas);
    setSalvando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      return;
    }
    onSalvo(resposta.mensagem);
  }

  async function excluir() {
    if (!aluno) return;
    setExcluindo("enviando");
    const resposta = await Api.excluirAluno(aluno.id_aluno);
    if (resposta.sucesso) {
      onExcluido(resposta.mensagem);
      return;
    }
    setErro(resposta.mensagem);
    setExcluindo(resposta.status === 409 ? "com-historico" : "perguntar");
  }

  return (
    <Modal titulo="Editar cadastro" aberto onFechar={onFechar}>
      {excluindo ? (
        <>
          <p>
            Excluir o cadastro de <b>{nomeDeExibicao(aluno.nome_aluno)}</b>? Use só para um cadastro feito <b>por engano</b>: ele some do sistema.
          </p>
          <p className="results-caption">
            Aluno com histórico (entradas, saídas, presenças, avisos, biometria...) não pode ser excluído: retire da escola - ele
            sai das listas e o histórico fica guardado.
          </p>
          {erro && (
            <p className="field-error show" role="alert">
              {erro}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => { setExcluindo(null); setErro(null); }} disabled={excluindo === "enviando"}>
              Voltar
            </button>
            {excluindo === "com-historico" ? (
              <button type="button" className="btn btn-primary" onClick={onRetirar}>
                Retirar da escola
              </button>
            ) : (
              <button type="button" className="btn btn-danger" onClick={excluir} disabled={excluindo === "enviando"} aria-busy={excluindo === "enviando"}>
                {excluindo === "enviando" ? "Excluindo…" : "Excluir cadastro"}
              </button>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={salvar} noValidate>
          <div className="modal-field">
            <label htmlFor="editar-nome">Nome do aluno</label>
            <input
              id="editar-nome"
              value={nome}
              maxLength={150}
              autoComplete="off"
              autoCapitalize="characters"
              // Só a exibição fica em maiúsculas: mudar o valor a cada tecla move o cursor para o fim.
              style={{ textTransform: "uppercase" }}
              onChange={(e) => {
                setNome(e.target.value);
                setErro(null);
              }}
              required
            />
            <p className="panel-meta">O nome dos alunos fica em letras maiúsculas.</p>
          </div>
          <div className="modal-field">
            <label htmlFor="editar-turma">Turma</label>
            <select id="editar-turma" value={idSala} onChange={(e) => setIdSala(e.target.value)}>
              {turmas.length === 0 && aluno.id_sala && <option value={aluno.id_sala}>Carregando…</option>}
              {turmas.map((turma) => (
                <option key={turma.id_sala} value={turma.id_sala}>
                  {turma.nome_sala}
                </option>
              ))}
            </select>
            {idSala && Number(idSala) !== aluno.id_sala && (
              <p className="panel-meta">
                Mudar de turma: as entradas e saídas de antes continuam com a turma em que aconteceram.
              </p>
            )}
          </div>
          <div className="modal-field-row">
            <div className="modal-field">
              <label htmlFor="editar-nascimento">Nascimento</label>
              <input id="editar-nascimento" type="date" value={nascimento} onChange={(e) => setNascimento(e.target.value)} />
            </div>
            <div className="modal-field">
              <label htmlFor="editar-genero">Gênero</label>
              <select id="editar-genero" value={genero} onChange={(e) => setGenero(e.target.value)}>
                {GENEROS.map((opcao) => (
                  <option key={opcao.valor} value={opcao.valor}>
                    {opcao.rotulo}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {erro && (
            <p className="field-error show" role="alert">
              {erro}
            </p>
          )}
          <div className="modal-actions">
            {podeExcluir && (
              <button type="button" className="btn btn-text btn-excluir-cadastro" onClick={() => { setExcluindo("perguntar"); setErro(null); }}>
                Excluir cadastro
              </button>
            )}
            <button type="button" className="btn" onClick={onFechar} disabled={salvando}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={salvando} aria-busy={salvando}>
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
