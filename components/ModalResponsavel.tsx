"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Modal } from "./Modal";
import { Icon } from "./Icon";
import { CpfResponsavel } from "./CpfResponsavel";
import { useToast } from "./Toast";
import { formatarCpf, formatarTelefone, nomeDeExibicao } from "@/lib/format";
import {
  digitosCpf,
  digitosTelefone,
  erroDoCpf,
  errosDoContato,
  emailValido,
  mascaraCpf,
  mascaraTelefone,
  rotuloEscolhaCanal,
  type ErrosContato,
} from "@/lib/responsavel";
import {
  GENEROS_RESPONSAVEL,
  PARENTESCOS_SUGERIDOS,
  ROTULOS_CANAL_RESPONSAVEL,
  ROTULOS_GENERO_RESPONSAVEL,
  type CanalResponsavel,
  type Responsavel,
  type ResponsavelEncontrado,
} from "@/lib/types";

interface AlunoDoVinculo {
  id_aluno: number;
  nome_aluno: string;
  turma?: string | null;
}

type Etapa = "cpf" | "vincular" | "cadastrar";
type CampoResponsavel = "nome" | "telefone" | "email";
type ErrosResponsavel = ErrosContato & { nome?: string };

/** Mensagem de erro de um campo, ligada a ele por aria-describedby. */
function ErroDoCampo({ id, mensagem }: { id: string; mensagem?: string | null }) {
  if (!mensagem) return null;
  return (
    <p id={id} className="field-error show">
      {mensagem}
    </p>
  );
}

/** Atributos de acessibilidade de um campo com erro visível. */
function invalido(id: string, mensagem?: string | null) {
  return mensagem ? { "aria-invalid": true as const, "aria-describedby": id } : {};
}

/** Foca o primeiro campo com erro, na ordem do formulário. */
function focarPrimeiroErro(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

/**
 * Responsável de um aluno, em etapas - antes buscar e cadastrar ficavam
 * no mesmo formulário e a equipe não sabia qual botão usar:
 *
 *   1. CPF: o sistema procura o responsável na escola.
 *   2a. Achou (irmão de outro aluno): mostra quem é e os alunos que já
 *       acompanha; é só confirmar o vínculo, sem digitar nada de novo.
 *   2b. Não achou: o cadastro, com o CPF já preenchido.
 *
 * CPF e telefone ficam só com os números no estado (a máscara é da tela);
 * o erro de um campo aparece depois de sair dele ou de tentar continuar.
 */
export function ModalResponsavel({
  aberto,
  aluno,
  alunos,
  onFechar,
  onSalvo,
}: {
  aberto: boolean;
  aluno?: AlunoDoVinculo;
  alunos?: AlunoDoVinculo[];
  onFechar: () => void;
  onSalvo: (mensagem: string) => void;
}) {
  const { mostrarToast } = useToast();
  const { plano } = useAuth();
  const [etapa, setEtapa] = useState<Etapa>("cpf");
  const [idAluno, setIdAluno] = useState<number | null>(aluno?.id_aluno ?? null);
  const [buscaAluno, setBuscaAluno] = useState("");
  const [cpf, setCpf] = useState("");
  const [cpfTocado, setCpfTocado] = useState(false);
  const [encontrado, setEncontrado] = useState<ResponsavelEncontrado | null>(null);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [genero, setGenero] = useState("");
  const [canal, setCanal] = useState<CanalResponsavel>("whatsapp");
  const [parentesco, setParentesco] = useState("");
  const [tocados, setTocados] = useState<Set<CampoResponsavel>>(new Set());
  const [tentouCadastrar, setTentouCadastrar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formCadastro = useRef<HTMLFormElement>(null);
  const campoCpf = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!aberto) return;
    setEtapa("cpf");
    setIdAluno(aluno?.id_aluno ?? null);
    setBuscaAluno("");
    setCpf("");
    setCpfTocado(false);
    setEncontrado(null);
    setNome("");
    setTelefone("");
    setEmail("");
    setGenero("");
    setCanal("whatsapp");
    setParentesco("");
    setTocados(new Set());
    setTentouCadastrar(false);
    setErro(null);
  }, [aberto, aluno?.id_aluno]);

  const escolhido = aluno ?? alunos?.find((a) => a.id_aluno === idAluno) ?? null;
  const nomeDoAluno = escolhido ? nomeDeExibicao(escolhido.nome_aluno) : "o aluno";
  const filtrados = useMemo(() => {
    const termo = buscaAluno.trim().toLowerCase();
    return (alunos ?? []).filter((a) => !termo || a.nome_aluno.toLowerCase().includes(termo)).slice(0, 8);
  }, [alunos, buscaAluno]);
  const jaVinculado = !!encontrado && !!escolhido && encontrado.alunos.some((a) => a.id_aluno === escolhido.id_aluno);

  const erroCpf = cpfTocado ? erroDoCpf(cpf) : null;
  const errosCadastro: ErrosResponsavel = {
    ...(nome.trim() ? {} : { nome: "Informe o nome do responsável." }),
    ...errosDoContato({ telefone, email, canal }),
  };
  const errosVisiveis: ErrosResponsavel = tentouCadastrar
    ? errosCadastro
    : Object.fromEntries(Object.entries(errosCadastro).filter(([campo]) => tocados.has(campo as CampoResponsavel)));

  async function procurarCpf(evento: FormEvent) {
    evento.preventDefault();
    if (!escolhido) {
      setErro("Escolha o aluno.");
      return;
    }
    setCpfTocado(true);
    if (erroDoCpf(cpf)) {
      campoCpf.current?.focus();
      return;
    }
    setEnviando(true);
    setErro(null);
    const resposta = await Api.buscarResponsavelPorCpf(cpf);
    setEnviando(false);
    if (resposta.sucesso && resposta.dados) {
      setEncontrado(resposta.dados);
      setEtapa("vincular");
      return;
    }
    if (resposta.status === 404) {
      setEtapa("cadastrar");
      return;
    }
    setErro(resposta.mensagem);
  }

  async function vincular() {
    if (!escolhido || !encontrado) return;
    setEnviando(true);
    const resposta = await Api.vincularResponsavel(escolhido.id_aluno, encontrado.id_responsavel, parentesco.trim() || null);
    setEnviando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      mostrarToast(resposta.mensagem, true);
      return;
    }
    onSalvo(`${encontrado.nome_responsavel} agora também é responsável por ${nomeDeExibicao(escolhido.nome_aluno)}.`);
  }

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    if (!escolhido) return;
    setTentouCadastrar(true);
    if (Object.keys(errosCadastro).length > 0) {
      // Espera a tela marcar os campos para focar o primeiro com erro.
      requestAnimationFrame(() => focarPrimeiroErro(formCadastro.current));
      return;
    }
    setEnviando(true);
    setErro(null);
    const resposta = await Api.addResponsavel(escolhido.id_aluno, {
      nome: nome.trim(),
      cpf,
      telefone,
      email: email.trim() || null,
      genero: genero || null,
      canal,
      parentesco: parentesco.trim() || null,
    });
    setEnviando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      mostrarToast(resposta.mensagem, true);
      return;
    }
    onSalvo(`${nome.trim()} cadastrado(a) como responsável por ${nomeDeExibicao(escolhido.nome_aluno)}.`);
  }

  const campoParentesco = (
    <CampoParentesco id="parentescoResponsavel" nomeAluno={nomeDoAluno} valor={parentesco} onMudar={setParentesco} />
  );

  return (
    <Modal titulo="Adicionar responsável" aberto={aberto} onFechar={onFechar}>
      <ol className="etapas" aria-label="Etapas">
        <li className={etapa === "cpf" ? "atual" : "feita"} aria-current={etapa === "cpf" ? "step" : undefined}>
          CPF
        </li>
        <li className={etapa === "cpf" ? "" : "atual"} aria-current={etapa === "cpf" ? undefined : "step"}>
          {etapa === "vincular" ? "Vincular" : "Dados"}
        </li>
      </ol>

      {etapa === "cpf" && (
        <form onSubmit={procurarCpf} noValidate>
          {!aluno && (
            <div className="modal-field">
              <label htmlFor="buscaAlunoResponsavel">Aluno</label>
              {escolhido ? (
                <div className="escolhido">
                  <span>
                    <b>{nomeDeExibicao(escolhido.nome_aluno)}</b>
                    {escolhido.turma && <> · {escolhido.turma}</>}
                  </span>
                  <button type="button" className="btn-text" onClick={() => setIdAluno(null)}>
                    Trocar
                  </button>
                </div>
              ) : (
                <>
                  <input
                    id="buscaAlunoResponsavel"
                    value={buscaAluno}
                    onChange={(e) => setBuscaAluno(e.target.value)}
                    placeholder="Digite o nome do aluno"
                    autoComplete="off"
                  />
                  <div className="lista-escolha" role="listbox" aria-label="Alunos">
                    {filtrados.map((a) => (
                      <button type="button" role="option" aria-selected={false} key={a.id_aluno} onClick={() => setIdAluno(a.id_aluno)}>
                        <span>{nomeDeExibicao(a.nome_aluno)}</span>
                        <span className="panel-meta">{a.turma ?? ""}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          <div className="modal-field">
            <label htmlFor="cpfResponsavel">CPF do responsável</label>
            <input
              id="cpfResponsavel"
              ref={campoCpf}
              value={mascaraCpf(cpf)}
              onChange={(e) => setCpf(digitosCpf(e.target.value))}
              onBlur={() => cpf && setCpfTocado(true)}
              placeholder="000.000.000-00"
              inputMode="numeric"
              autoComplete="off"
              autoFocus={!!aluno}
              {...invalido("cpfResponsavelErro", erroCpf)}
            />
            <ErroDoCampo id="cpfResponsavelErro" mensagem={erroCpf} />
          </div>
          <p className="results-caption">
            Primeiro o sistema procura o CPF: se a pessoa já é responsável por outro aluno da escola (um irmão, por exemplo), é só
            confirmar o vínculo.
          </p>
          {erro && <p className="field-error show">{erro}</p>}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
              {enviando ? "Procurando…" : "Continuar"}
            </button>
          </div>
        </form>
      )}

      {etapa === "vincular" && encontrado && (
        <div>
          <div className="cartao-responsavel">
            <div className="avatar">
              <Icon name="user" />
            </div>
            <div>
              <div className="student-name">{encontrado.nome_responsavel}</div>
              <div className="panel-meta">
                CPF {formatarCpf(encontrado.cpf_responsavel)} · {formatarTelefone(encontrado.telefone_responsavel)}
                {encontrado.email_responsavel && <> · {encontrado.email_responsavel}</>}
              </div>
              <div className="panel-meta">
                Contato por {ROTULOS_CANAL_RESPONSAVEL[encontrado.canal_preferido ?? "whatsapp"]} · já acompanha{" "}
                {encontrado.alunos.map((a) => `${nomeDeExibicao(a.nome_aluno)} (${a.nome_sala})`).join(", ")}
              </div>
            </div>
          </div>
          {jaVinculado ? (
            <p className="results-caption">Esta pessoa já é responsável por {nomeDeExibicao(escolhido?.nome_aluno)}.</p>
          ) : (
            campoParentesco
          )}
          {erro && <p className="field-error show">{erro}</p>}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setEtapa("cpf")}>
              Voltar
            </button>
            <button type="button" className="btn btn-primary" onClick={vincular} disabled={enviando || jaVinculado} aria-busy={enviando}>
              {enviando ? "Vinculando…" : `Vincular a ${nomeDoAluno}`}
            </button>
          </div>
        </div>
      )}

      {etapa === "cadastrar" && (
        <form onSubmit={cadastrar} ref={formCadastro} noValidate>
          <div className="modal-summary">
            Nenhum responsável com o CPF <b>{formatarCpf(cpf)}</b> nesta escola. Preencha os dados para cadastrar.
          </div>
          <CamposDoResponsavel
            prefixo="novoResponsavel"
            nome={nome}
            telefone={telefone}
            email={email}
            genero={genero}
            canal={canal}
            erros={errosVisiveis}
            envioAutomatico={!!plano?.envio_automatico}
            onNome={setNome}
            onTelefone={setTelefone}
            onEmail={setEmail}
            onGenero={setGenero}
            onCanal={setCanal}
            onSair={(campo) => setTocados((atual) => new Set(atual).add(campo))}
            autoFocusNome
          >
            {campoParentesco}
          </CamposDoResponsavel>
          {erro && <p className="field-error show">{erro}</p>}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setEtapa("cpf")}>
              Voltar
            </button>
            <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
              {enviando ? "Salvando…" : "Cadastrar e vincular"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function CampoParentesco({
  id,
  nomeAluno,
  valor,
  onMudar,
}: {
  id: string;
  nomeAluno: string;
  valor: string;
  onMudar: (valor: string) => void;
}) {
  return (
    <div className="modal-field">
      <label htmlFor={id}>Parentesco com {nomeAluno}</label>
      <input id={id} list={`${id}Sugestoes`} value={valor} onChange={(e) => onMudar(e.target.value)} placeholder="Opcional. Ex.: Mãe" maxLength={30} />
      <datalist id={`${id}Sugestoes`}>
        {PARENTESCOS_SUGERIDOS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </div>
  );
}

/**
 * Nome, contato, canal e gênero do responsável, em duas colunas - os
 * mesmos campos e regras no cadastro e na edição. O parentesco vem como
 * filho, ao lado do e-mail.
 */
function CamposDoResponsavel({
  prefixo,
  nome,
  telefone,
  email,
  genero,
  canal,
  erros,
  envioAutomatico,
  onNome,
  onTelefone,
  onEmail,
  onGenero,
  onCanal,
  onSair,
  autoFocusNome = false,
  children,
}: {
  prefixo: string;
  nome: string;
  telefone: string;
  email: string;
  genero: string;
  canal: CanalResponsavel;
  erros: ErrosResponsavel;
  envioAutomatico: boolean;
  onNome: (valor: string) => void;
  onTelefone: (digitos: string) => void;
  onEmail: (valor: string) => void;
  onGenero: (valor: string) => void;
  onCanal: (canal: CanalResponsavel) => void;
  onSair: (campo: CampoResponsavel) => void;
  autoFocusNome?: boolean;
  children?: ReactNode;
}) {
  const id = (campo: string) => `${prefixo}${campo}`;
  return (
    <>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor={id("Nome")}>Nome</label>
          <input
            id={id("Nome")}
            value={nome}
            onChange={(e) => onNome(e.target.value)}
            onBlur={() => onSair("nome")}
            maxLength={150}
            autoComplete="off"
            autoFocus={autoFocusNome}
            {...invalido(id("NomeErro"), erros.nome)}
          />
          <ErroDoCampo id={id("NomeErro")} mensagem={erros.nome} />
        </div>
        <div className="modal-field">
          <label htmlFor={id("Telefone")}>{canal === "email" ? "Telefone" : "Celular (WhatsApp)"}</label>
          <input
            id={id("Telefone")}
            value={mascaraTelefone(telefone)}
            onChange={(e) => onTelefone(digitosTelefone(e.target.value))}
            onBlur={() => onSair("telefone")}
            placeholder="(11) 99999-0000"
            inputMode="tel"
            autoComplete="off"
            {...invalido(id("TelefoneErro"), erros.telefone)}
          />
          <ErroDoCampo id={id("TelefoneErro")} mensagem={erros.telefone} />
        </div>
      </div>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor={id("Email")}>{canal === "whatsapp" ? "E-mail (opcional)" : "E-mail"}</label>
          <input
            id={id("Email")}
            type="email"
            value={email}
            onChange={(e) => onEmail(e.target.value)}
            onBlur={() => onSair("email")}
            maxLength={150}
            autoComplete="off"
            {...invalido(id("EmailErro"), erros.email)}
          />
          <ErroDoCampo id={id("EmailErro")} mensagem={erros.email} />
        </div>
        <div className="modal-field">
          <label htmlFor={id("Genero")}>Gênero (opcional)</label>
          <select id={id("Genero")} value={genero} onChange={(e) => onGenero(e.target.value)}>
            <option value="">Não informado</option>
            {GENEROS_RESPONSAVEL.map((g) => (
              <option key={g} value={g}>
                {ROTULOS_GENERO_RESPONSAVEL[g]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <EscolhaCanal canal={canal} onMudar={onCanal} envioAutomatico={envioAutomatico} nome={id("Canal")} />
      {children}
    </>
  );
}

/** Por onde a escola fala com o responsável: no Básico cada aviso é enviado à mão; no Pro, sai sozinho. */
export function EscolhaCanal({
  canal,
  onMudar,
  envioAutomatico,
  nome = "canalResponsavel",
}: {
  canal: CanalResponsavel;
  onMudar: (canal: CanalResponsavel) => void;
  envioAutomatico: boolean;
  nome?: string;
}) {
  return (
    <fieldset className="modal-field escolha-canal">
      <legend>{rotuloEscolhaCanal(envioAutomatico)}</legend>
      {(Object.keys(ROTULOS_CANAL_RESPONSAVEL) as CanalResponsavel[]).map((opcao) => (
        <label key={opcao} className={`opcao-canal${canal === opcao ? " ativa" : ""}`}>
          <input type="radio" name={nome} value={opcao} checked={canal === opcao} onChange={() => onMudar(opcao)} />
          <span className="opcao-canal-marca" aria-hidden="true" />
          {ROTULOS_CANAL_RESPONSAVEL[opcao]}
        </label>
      ))}
    </fieldset>
  );
}

/** Corrige telefone, e-mail, canal e o parentesco com um aluno - antes era preciso remover e cadastrar de novo. */
export function ModalEditarResponsavel({
  responsavel,
  idAluno,
  nomeAluno,
  onFechar,
  onSalvo,
}: {
  responsavel: Responsavel | null;
  idAluno?: number;
  nomeAluno?: string;
  onFechar: () => void;
  onSalvo: (mensagem: string) => void;
}) {
  const { mostrarToast } = useToast();
  const { plano } = useAuth();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [genero, setGenero] = useState("");
  const [canal, setCanal] = useState<CanalResponsavel>("whatsapp");
  const [parentesco, setParentesco] = useState("");
  const [tocados, setTocados] = useState<Set<CampoResponsavel>>(new Set());
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!responsavel) return;
    setNome(responsavel.nome_responsavel);
    setTelefone(digitosTelefone(responsavel.telefone_responsavel ?? ""));
    setEmail(responsavel.email_responsavel ?? "");
    setGenero(responsavel.genero_responsavel ?? "");
    setCanal(responsavel.canal_preferido ?? "whatsapp");
    setParentesco(responsavel.parentesco ?? "");
    setTocados(new Set());
    setTentou(false);
    setErro(null);
  }, [responsavel]);

  // Como a API: cadastro antigo com telefone fixo e WhatsApp continua
  // editável (o nome, por exemplo); a regra do canal vale quando o contato muda.
  const mudouContato =
    !!responsavel &&
    (telefone !== digitosTelefone(responsavel.telefone_responsavel ?? "") ||
      canal !== (responsavel.canal_preferido ?? "whatsapp") ||
      email.trim().toLowerCase() !== (responsavel.email_responsavel ?? ""));
  const errosContato = errosDoContato({ telefone, email, canal });
  const errosEdicao: ErrosResponsavel = {
    ...(nome.trim() ? {} : { nome: "Informe o nome do responsável." }),
    ...(mudouContato
      ? errosContato
      : {
          ...(telefone.length >= 10 ? {} : { telefone: errosContato.telefone }),
          ...(email.trim() && !emailValido(email) ? { email: errosContato.email } : {}),
        }),
  };
  const errosVisiveis: ErrosResponsavel = tentou
    ? errosEdicao
    : Object.fromEntries(Object.entries(errosEdicao).filter(([campo]) => tocados.has(campo as CampoResponsavel)));

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (!responsavel) return;
    setTentou(true);
    if (Object.values(errosEdicao).some(Boolean)) {
      requestAnimationFrame(() => focarPrimeiroErro(form.current));
      return;
    }
    setEnviando(true);
    setErro(null);
    const resposta = await Api.atualizarResponsavel(responsavel.id_responsavel, {
      nome_responsavel: nome.trim(),
      telefone_responsavel: telefone,
      email_responsavel: email.trim() || null,
      genero_responsavel: genero || null,
      canal_preferido: canal,
      ...(idAluno ? { id_aluno: idAluno, parentesco: parentesco.trim() || null } : {}),
    });
    setEnviando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      mostrarToast(resposta.mensagem, true);
      return;
    }
    onSalvo(`Dados de ${nome.trim()} atualizados.`);
  }

  return (
    <Modal titulo="Editar responsável" aberto={!!responsavel} onFechar={onFechar}>
      <form onSubmit={aoEnviar} ref={form} noValidate>
        <div className="modal-summary">
          {responsavel && (
            <CpfResponsavel idResponsavel={responsavel.id_responsavel} cpf={responsavel.cpf_responsavel} nome={responsavel.nome_responsavel} />
          )}{" "}
          (o CPF não muda: é o que identifica a pessoa).
        </div>
        <CamposDoResponsavel
          prefixo="editarResponsavel"
          nome={nome}
          telefone={telefone}
          email={email}
          genero={genero}
          canal={canal}
          erros={errosVisiveis}
          envioAutomatico={!!plano?.envio_automatico}
          onNome={setNome}
          onTelefone={setTelefone}
          onEmail={setEmail}
          onGenero={setGenero}
          onCanal={setCanal}
          onSair={(campo) => setTocados((atual) => new Set(atual).add(campo))}
        >
          {idAluno && (
            <CampoParentesco id="editarParentesco" nomeAluno={nomeAluno ? nomeDeExibicao(nomeAluno) : "o aluno"} valor={parentesco} onMudar={setParentesco} />
          )}
        </CamposDoResponsavel>
        {erro && <p className="field-error show">{erro}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
