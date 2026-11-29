"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { Icon } from "@/components/Icon";
import { classeBadgeStatus, formatarData, formatarPercentual } from "@/lib/format";
import {
  REGRAS_DEMO,
  horarioSugerido,
  registrarNaDemo,
  turmaDoAluno,
  type EstadoDemo,
  type ResultadoRegistroDemo,
  type TipoRegistroDemo,
} from "@/lib/demo";
import { MensagemAviso, NOME_TIPO } from "./MensagemAviso";

const MOTIVOS = ["Trânsito", "Consulta médica", "Perdeu o ônibus", "Buscado pelo responsável"];

/**
 * Registrar uma entrada atrasada ou saída antecipada na escola fictícia.
 * As mesmas conferências do sistema (horário da turma, tolerância, um por
 * dia); o resultado mostra a situação do aluno e as mensagens que a
 * família receberia. Tudo só na memória.
 */
export function ModalRegistroDemo({
  estado,
  pedido,
  onFechar,
  onRegistrado,
}: {
  estado: EstadoDemo;
  pedido: { idAluno: number | null; tipo: TipoRegistroDemo } | null;
  onFechar: () => void;
  onRegistrado: (estado: EstadoDemo) => void;
}) {
  const alunosOrdenados = [...estado.alunos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const inicial = estado.alunos.find((a) => a.id === pedido?.idAluno) ?? null;
  const [idAluno, setIdAluno] = useState<number | null>(inicial?.id ?? null);
  const [tipo, setTipo] = useState<TipoRegistroDemo>(pedido?.tipo ?? "atraso");
  const [hora, setHora] = useState(inicial ? horarioSugerido(turmaDoAluno(estado, inicial), pedido?.tipo ?? "atraso") : "");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Extract<ResultadoRegistroDemo, { ok: true }> | null>(null);

  const aluno = estado.alunos.find((a) => a.id === idAluno) ?? null;
  const turma = aluno ? turmaDoAluno(estado, aluno) : null;

  function escolher(novoAluno: number | null, novoTipo: TipoRegistroDemo) {
    setIdAluno(novoAluno);
    setTipo(novoTipo);
    const escolhido = estado.alunos.find((a) => a.id === novoAluno);
    if (escolhido) setHora(horarioSugerido(turmaDoAluno(estado, escolhido), novoTipo));
    setErro(null);
  }

  function registrar(evento: FormEvent) {
    evento.preventDefault();
    const feito = registrarNaDemo(estado, { idAluno: idAluno ?? -1, tipo, hora, motivo: motivo || null });
    if (!feito.ok) {
      setErro(feito.erro);
      return;
    }
    setResultado(feito);
    onRegistrado(feito.estado);
  }

  if (resultado) {
    const registrado = resultado.estado.alunos.find((a) => a.id === resultado.registro.idAluno)!;
    const mudou = resultado.antes.status !== resultado.depois.status;
    return (
      <Modal
        titulo="Registrado nesta demonstração"
        aberto={!!pedido}
        onFechar={onFechar}
        footer={
          <button type="button" className="btn btn-primary" onClick={onFechar}>
            Fechar
          </button>
        }
      >
        <div className="modal-summary" role="status">
          <b>{NOME_TIPO[resultado.registro.tipo]}</b> de {registrado.nome} hoje ({formatarData(resultado.registro.data)}), às{" "}
          {resultado.registro.hora}. Fica só nesta aba: recarregar apaga.
        </div>
        <div className="demo-antes-depois">
          <span className="panel-meta">Situação nos últimos {REGRAS_DEMO.janelaDias} dias</span>
          <div>
            <span className={classeBadgeStatus(resultado.antes.status)}>{resultado.antes.status}</span>
            <Icon name="arrowRight" />
            <span className={classeBadgeStatus(resultado.depois.status)}>{resultado.depois.status}</span>
            <span className="panel-meta">
              {resultado.depois.ocorrencias} ({formatarPercentual(resultado.depois.taxa)} dos dias de aula)
            </span>
          </div>
          {mudou && resultado.avisos.some((a) => a.tipo === "limite") && (
            <p className="demo-alerta-novo">
              <Icon name="alert" /> Passou do limite de {REGRAS_DEMO.limitePercentual}%: o aluno está em Alertas e a família é avisada.
            </p>
          )}
        </div>
        <h4 className="demo-subtitulo">O que a família receberia</h4>
        <ul className="demo-avisos">
          {resultado.avisos.map((aviso) => (
            <li key={aviso.id}>
              <MensagemAviso aviso={aviso} />
            </li>
          ))}
        </ul>
      </Modal>
    );
  }

  return (
    <Modal titulo="Registrar na portaria" aberto={!!pedido} onFechar={onFechar}>
      <form onSubmit={registrar} noValidate>
        <div className="modal-field">
          <label htmlFor="demo-aluno">Aluno</label>
          <select
            id="demo-aluno"
            value={idAluno ?? ""}
            onChange={(e) => escolher(e.target.value ? Number(e.target.value) : null, tipo)}
            autoFocus={!inicial}
          >
            <option value="">Escolha o aluno</option>
            {alunosOrdenados.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome} · {turmaDoAluno(estado, a).nome}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="modal-field demo-tipo">
          <legend>O que aconteceu</legend>
          {(["atraso", "saida"] as const).map((opcao) => (
            <label key={opcao} className="checkbox-field">
              <input type="radio" name="demo-tipo" checked={tipo === opcao} onChange={() => escolher(idAluno, opcao)} />
              {NOME_TIPO[opcao]}
            </label>
          ))}
        </fieldset>
        <div className="modal-field">
          <label htmlFor="demo-hora">Horário</label>
          <input id="demo-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-describedby="demo-hora-dica" />
          <p className="dica-campo" id="demo-hora-dica">
            {turma
              ? `${turma.nome}: aula das ${turma.inicio} às ${turma.fim}${tipo === "atraso" ? `, tolerância de ${REGRAS_DEMO.toleranciaMinutos} minutos` : ""}.`
              : "Escolha o aluno para ver o horário da turma."}{" "}
            O dia é {formatarData(estado.hoje)}.
          </p>
        </div>
        <div className="modal-field">
          <label htmlFor="demo-motivo">
            Motivo <span className="opcional">(opcional)</span>
          </label>
          <input id="demo-motivo" list="demo-motivos" value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} />
          <datalist id="demo-motivos">
            {MOTIVOS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
        {erro && (
          <p className="field-error" role="alert">
            {erro}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" /> Registrar
          </button>
        </div>
      </form>
    </Modal>
  );
}
