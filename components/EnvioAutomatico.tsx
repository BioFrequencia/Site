"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatarDataHora } from "@/lib/format";
import { credencialMascarada, NOME_DO_PROVEDOR, remetenteLegivel, situacaoDoCanalNoPlano } from "@/lib/envio";
import type { CanaisDeEnvio, CanalEnvio, ProvedorEmail, TipoCanalEnvio } from "@/lib/types";
import { Esqueleto } from "./Esqueleto";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

const TITULO: Record<TipoCanalEnvio, string> = { email: "E-mail da escola", whatsapp: "WhatsApp da escola" };

/**
 * Escola > Envio automático. No Pro, os avisos às famílias saem sozinhos,
 * pelo e-mail e pelo WhatsApp do BioFrequência; no Básico, ficam prontos
 * em Notificações para a escola mandar com um clique. Opcional (avançado,
 * do Pro): o e-mail e o WhatsApp da PRÓPRIA escola. A chave fica cifrada no
 * servidor e nunca volta para a tela: só o final dela. Toda a equipe vê;
 * só a gestão altera.
 */
export function AbaEnvioAutomatico({ irParaPlano }: { irParaPlano: () => void }) {
  const [dados, setDados] = useState<CanaisDeEnvio | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const resposta = await Api.canaisDeEnvio();
    if (resposta.sucesso && resposta.dados) {
      setDados(resposta.dados);
      setErro(null);
    } else {
      setErro(resposta.mensagem);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (erro) return <div className="error-block">{erro}</div>;
  if (!dados) return <Esqueleto variante="cartoes" texto="Carregando o envio automático…" />;

  // API de antes dos planos: sem o campo, o envio automático vale para todas.
  const incluido = dados.envio_automatico !== false;
  const podeSalvar = dados.pode_editar && dados.chave_servidor;
  const temCanalProprio = !!(dados.canais.email || dados.canais.whatsapp);
  return (
    <>
      <section className="panel secao" aria-labelledby="envio-situacao">
        <div className="panel-head">
          <h2 id="envio-situacao">Avisos às famílias</h2>
          <span className={incluido ? "badge badge--enviada" : "badge badge--neutral"}>
            {incluido ? "Envio automático ligado" : "Disponível no plano Pro"}
          </span>
        </div>
        {incluido ? (
          <p className="results-caption">
            Os avisos saem sozinhos, por e-mail e WhatsApp: a cada registro, quando o aluno passa do limite e no resumo semanal ou
            mensal. Não precisa configurar nada.
          </p>
        ) : (
          <>
            <p className="results-caption">
              No plano da escola, os avisos ficam prontos em <b>Notificações</b> e a equipe manda com um clique, pelo WhatsApp ou pelo
              e-mail da escola. No plano <b>Pro</b>, eles saem sozinhos: a cada registro, quando o aluno passa do limite e no resumo
              semanal ou mensal às famílias.
            </p>
            {dados.motivo_envio_manual?.codigo === "pagamento_em_atraso" && (
              <p className="field-error show">{dados.motivo_envio_manual.texto}</p>
            )}
            <div className="canal-envio-acoes">
              <button type="button" className="btn btn-primary" onClick={irParaPlano}>
                Conhecer o plano Pro
              </button>
            </div>
          </>
        )}
      </section>

      <details className="panel secao envio-avancado" open={temCanalProprio}>
        <summary>
          <span>Avançado: enviar pelo e-mail e pelo número da própria escola (opcional{incluido ? "" : ", do plano Pro"})</span>
          <Icon name="chevronDown" />
        </summary>
        <p className="results-caption">
          Sem isso, os avisos do Pro saem pelo e-mail e pelo WhatsApp do BioFrequência. Cada escola usa os seus: um remetente ou número
          que já é de outra escola é recusado.
          {incluido ? "" : " Dá para deixar configurado agora: passa a valer quando a escola estiver no Pro."}
          {dados.pode_editar ? "" : " Só a gestão altera."}
        </p>
        {dados.pode_editar && !dados.chave_servidor && (
          <div className="aviso-dia" role="status">
            <Icon name="alert" />
            <span>
              O servidor ainda não tem a chave que protege as credenciais: nada pode ser salvo por enquanto. Avise a equipe do
              BioFrequência.
            </span>
          </div>
        )}
        <div className="grid-2 grid-iguais grid-canais">
          {(["email", "whatsapp"] as const).map((tipo) => (
            <PainelCanal
              key={tipo}
              tipo={tipo}
              canal={dados.canais[tipo]}
              sistema={dados.sistema[tipo]}
              incluido={incluido}
              podeEditar={dados.pode_editar}
              podeSalvar={podeSalvar}
              aoMudar={carregar}
            />
          ))}
        </div>
      </details>
    </>
  );
}

/** O que a tela mostra de um canal salvo: nada de segredo, da chave só o final. */
function linhasDoCanal(canal: CanalEnvio): [string, string][] {
  if (canal.provedor === "meta") {
    return [
      ["Número", remetenteLegivel(canal.remetente)],
      ["ID do número", canal.id_numero ?? "-"],
      ["Modelo", canal.modelo ? `${canal.modelo} (${canal.idioma_modelo ?? "pt_BR"})` : "-"],
      ["Token", credencialMascarada(canal.credencial_final) ?? "-"],
    ];
  }
  return [
    ["Provedor", NOME_DO_PROVEDOR[canal.provedor]],
    ["Remetente", canal.nome_remetente ? `${canal.nome_remetente} <${canal.remetente}>` : canal.remetente],
    ["Chave de API", credencialMascarada(canal.credencial_final) ?? "-"],
  ];
}

function PainelCanal({
  tipo,
  canal,
  sistema,
  incluido,
  podeEditar,
  podeSalvar,
  aoMudar,
}: {
  tipo: TipoCanalEnvio;
  canal: CanalEnvio | null;
  sistema: boolean;
  /** false: plano sem envio automático (o canal fica guardado para o Pro; sem envio de teste). */
  incluido: boolean;
  podeEditar: boolean;
  podeSalvar: boolean;
  aoMudar: () => void;
}) {
  const { mostrarToast } = useToast();
  const [editando, setEditando] = useState(false);
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const situacao = situacaoDoCanalNoPlano(tipo, canal, sistema, incluido);

  function aoSalvar(mensagem: string) {
    setEditando(false);
    mostrarToast(mensagem);
    aoMudar();
  }

  async function remover() {
    setRemovendo(true);
    const resposta = await Api.removerCanalDeEnvio(tipo);
    setRemovendo(false);
    setConfirmandoRemocao(false);
    mostrarToast(resposta.mensagem, !resposta.sucesso);
    if (resposta.sucesso) aoMudar();
  }

  return (
    <section className="panel canal-envio" aria-labelledby={`canal-${tipo}`}>
      <div className="panel-head canal-envio-topo">
        <h2 id={`canal-${tipo}`}>{TITULO[tipo]}</h2>
        <span className={situacao.classe}>{situacao.texto}</span>
      </div>
      <p className={canal?.ultimo_erro ? "erro-envio canal-envio-erro" : "results-caption"}>{situacao.detalhe}</p>

      {canal && (
        <dl className="lista-dados">
          {linhasDoCanal(canal).map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt>{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {canal?.atualizado_em && (
        <p className="panel-meta">
          Atualizado em {formatarDataHora(canal.atualizado_em)}
          {canal.atualizado_por ? ` por ${canal.atualizado_por}` : ""}
        </p>
      )}

      {podeEditar &&
        (editando ? (
          tipo === "email" ? (
            <FormularioEmail canal={canal} aoCancelar={() => setEditando(false)} aoSalvar={aoSalvar} />
          ) : (
            <FormularioWhatsapp canal={canal} aoCancelar={() => setEditando(false)} aoSalvar={aoSalvar} />
          )
        ) : (
          <div className="canal-envio-acoes">
            <button type="button" className={canal ? "btn" : "btn btn-primary"} onClick={() => setEditando(true)} disabled={!podeSalvar}>
              {canal ? "Alterar" : tipo === "email" ? "Configurar o e-mail" : "Configurar o WhatsApp"}
            </button>
            {canal && (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmandoRemocao(true)}>
                Remover
              </button>
            )}
          </div>
        ))}
      {podeEditar && canal && !editando && incluido && <EnvioDeTeste tipo={tipo} aoTerminar={aoMudar} />}
      {podeEditar && canal && !editando && !incluido && <p className="panel-meta">O envio de teste fica disponível no plano Pro.</p>}

      <details className="canal-envio-ajuda">
        <summary>
          <span>Como configurar</span>
          <Icon name="chevronDown" />
        </summary>
        {tipo === "email" ? <AjudaEmail /> : <AjudaWhatsapp />}
      </details>

      <Modal titulo={`Remover o ${tipo === "email" ? "e-mail" : "WhatsApp"} da escola?`} aberto={confirmandoRemocao} onFechar={() => setConfirmandoRemocao(false)}>
        <p className="results-caption">
          A chave é apagada do servidor.{" "}
          {!incluido
            ? "Os avisos continuam prontos em Notificações, para a escola mandar com um clique."
            : sistema
              ? "Os avisos passam a sair pelo canal do BioFrequência."
              : "Sem outro canal, os avisos ficam em Notificações, para a escola mandar por outro meio."}
        </p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setConfirmandoRemocao(false)} disabled={removendo}>
            Cancelar
          </button>
          <button type="button" className="btn btn-danger" onClick={remover} disabled={removendo} aria-busy={removendo}>
            {removendo ? "Removendo…" : "Remover"}
          </button>
        </div>
      </Modal>
    </section>
  );
}

/** A chave ou o token: só vai, nunca volta. Em branco, mantém a salva (mesmo provedor). */
function CampoCredencial({
  id,
  rotulo,
  valor,
  aoMudar,
  finalSalvo,
  exemplo,
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  finalSalvo: string | null;
  exemplo: string;
}) {
  return (
    <div className="modal-field">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        type="password"
        autoComplete="new-password"
        spellCheck={false}
        value={valor}
        placeholder={finalSalvo ? `Em branco, mantém a salva (${credencialMascarada(finalSalvo)})` : exemplo}
        aria-describedby={`${id}-ajuda`}
        onChange={(e) => aoMudar(e.target.value)}
      />
      <p className="panel-meta" id={`${id}-ajuda`}>
        Fica cifrada no servidor e não volta para a tela: depois de salva, aparece só o final dela.
      </p>
    </div>
  );
}

interface PropsDoFormulario {
  canal: CanalEnvio | null;
  aoCancelar: () => void;
  aoSalvar: (mensagem: string) => void;
}

function FormularioEmail({ canal, aoCancelar, aoSalvar }: PropsDoFormulario) {
  const [provedor, setProvedor] = useState<ProvedorEmail>(canal?.provedor === "resend" ? "resend" : "brevo");
  const [remetente, setRemetente] = useState(canal?.remetente ?? "");
  const [nome, setNome] = useState(canal?.nome_remetente ?? "");
  const [chave, setChave] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Trocar de provedor pede a chave do novo: a salva é do outro.
  const finalSalvo = canal && canal.provedor === provedor ? canal.credencial_final : null;

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    const resposta = await Api.salvarCanalEmail({
      provedor,
      remetente: remetente.trim(),
      nome_remetente: nome.trim(),
      ...(chave.trim() ? { credencial: chave.trim() } : {}),
    });
    setSalvando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      return;
    }
    aoSalvar(resposta.mensagem);
  }

  return (
    <form className="canal-envio-form" onSubmit={salvar} noValidate>
      <div className="modal-field">
        <label htmlFor="email-provedor">Provedor</label>
        <select
          id="email-provedor"
          value={provedor}
          onChange={(e) => {
            setProvedor(e.target.value as ProvedorEmail);
            setErro(null);
          }}
        >
          <option value="brevo">Brevo - serve um e-mail comum, como o Gmail da escola</option>
          <option value="resend">Resend - precisa de um domínio próprio verificado</option>
        </select>
      </div>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor="email-remetente">E-mail que envia os avisos</label>
          <input
            id="email-remetente"
            type="email"
            autoComplete="off"
            placeholder="secretaria@escola.sp.gov.br"
            value={remetente}
            onChange={(e) => {
              setRemetente(e.target.value);
              setErro(null);
            }}
          />
        </div>
        <div className="modal-field">
          <label htmlFor="email-nome">Nome que aparece (opcional)</label>
          <input id="email-nome" autoComplete="off" maxLength={100} placeholder="Nome da escola" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
      </div>
      <CampoCredencial
        id="email-chave"
        rotulo="Chave de API"
        valor={chave}
        aoMudar={(valor) => {
          setChave(valor);
          setErro(null);
        }}
        finalSalvo={finalSalvo}
        exemplo={provedor === "brevo" ? "xkeysib-…" : "re_…"}
      />
      {erro && (
        <p className="field-error show" role="alert">
          {erro}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={salvando} aria-busy={salvando}>
          {salvando ? "Conferindo…" : "Salvar e conferir"}
        </button>
      </div>
    </form>
  );
}

function FormularioWhatsapp({ canal, aoCancelar, aoSalvar }: PropsDoFormulario) {
  const [numero, setNumero] = useState(canal ? remetenteLegivel(canal.remetente) : "");
  const [idNumero, setIdNumero] = useState(canal?.id_numero ?? "");
  const [modelo, setModelo] = useState(canal?.modelo ?? "");
  const [idioma, setIdioma] = useState(canal?.idioma_modelo ?? "pt_BR");
  const [token, setToken] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    const resposta = await Api.salvarCanalWhatsapp({
      numero: numero.trim(),
      id_numero: idNumero.trim(),
      modelo: modelo.trim(),
      idioma_modelo: idioma.trim(),
      ...(token.trim() ? { credencial: token.trim() } : {}),
    });
    setSalvando(false);
    if (!resposta.sucesso) {
      setErro(resposta.mensagem);
      return;
    }
    aoSalvar(resposta.mensagem);
  }

  function mudar(setter: (valor: string) => void) {
    return (valor: string) => {
      setter(valor);
      setErro(null);
    };
  }

  return (
    <form className="canal-envio-form" onSubmit={salvar} noValidate>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor="whatsapp-numero">Número do WhatsApp da escola</label>
          <input
            id="whatsapp-numero"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="(11) 99999-1111"
            value={numero}
            onChange={(e) => mudar(setNumero)(e.target.value)}
          />
        </div>
        <div className="modal-field">
          <label htmlFor="whatsapp-id">ID do número de telefone (Meta)</label>
          <input
            id="whatsapp-id"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Não é o telefone: um número longo"
            value={idNumero}
            onChange={(e) => mudar(setIdNumero)(e.target.value)}
          />
        </div>
      </div>
      <div className="modal-field-row">
        <div className="modal-field">
          <label htmlFor="whatsapp-modelo">Nome do modelo aprovado</label>
          <input
            id="whatsapp-modelo"
            autoComplete="off"
            spellCheck={false}
            placeholder="aviso_escola"
            value={modelo}
            onChange={(e) => mudar(setModelo)(e.target.value)}
          />
        </div>
        <div className="modal-field">
          <label htmlFor="whatsapp-idioma">Idioma do modelo</label>
          <input id="whatsapp-idioma" autoComplete="off" spellCheck={false} value={idioma} onChange={(e) => mudar(setIdioma)(e.target.value)} />
        </div>
      </div>
      <CampoCredencial
        id="whatsapp-token"
        rotulo="Token de acesso permanente"
        valor={token}
        aoMudar={mudar(setToken)}
        finalSalvo={canal?.credencial_final ?? null}
        exemplo="Token do usuário do sistema (Meta)"
      />
      {erro && (
        <p className="field-error show" role="alert">
          {erro}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={salvando} aria-busy={salvando}>
          {salvando ? "Conferindo…" : "Salvar e conferir"}
        </button>
      </div>
    </form>
  );
}

/**
 * Manda uma mensagem de verdade pelo canal da escola para quem está
 * configurando. "Enviado" quer dizer que o provedor aceitou: vale conferir
 * se chegou. O resultado vira a situação do canal (conferido ou o erro).
 */
function EnvioDeTeste({ tipo, aoTerminar }: { tipo: TipoCanalEnvio; aoTerminar: () => void }) {
  const { coordenacao } = useAuth();
  const [destino, setDestino] = useState(tipo === "email" ? coordenacao?.email_coordenacao ?? "" : "");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);

  async function testar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    const resposta = await Api.testarCanalDeEnvio(tipo, destino.trim());
    setEnviando(false);
    setResultado({ ok: resposta.sucesso, texto: resposta.mensagem });
    aoTerminar();
  }

  return (
    <form className="canal-envio-teste" onSubmit={testar} noValidate>
      <div className="modal-field">
        <label htmlFor={`teste-${tipo}`}>Enviar teste para</label>
        <div className="canal-envio-teste-linha">
          <input
            id={`teste-${tipo}`}
            type={tipo === "email" ? "email" : "tel"}
            inputMode={tipo === "email" ? "email" : "tel"}
            autoComplete={tipo === "email" ? "email" : "tel"}
            placeholder={tipo === "email" ? "seu-email@escola.sp.gov.br" : "Seu celular com DDD"}
            value={destino}
            onChange={(e) => {
              setDestino(e.target.value);
              setResultado(null);
            }}
          />
          <button type="submit" className="btn" disabled={enviando || !destino.trim()} aria-busy={enviando}>
            <Icon name="send" /> {enviando ? "Enviando…" : "Enviar teste"}
          </button>
        </div>
      </div>
      {resultado && (
        <p className={resultado.ok ? "results-caption" : "field-error show"} role="status">
          {resultado.texto}
        </p>
      )}
    </form>
  );
}

function AjudaEmail() {
  return (
    <ol className="canal-envio-passos">
      <li>
        <b>Brevo</b>, para um e-mail comum (como o Gmail da escola): crie a conta da escola em brevo.com, adicione e confirme o
        e-mail em <i>Remetentes</i> e gere uma chave em <i>SMTP e API › Chaves de API</i> (começa com <code>xkeysib-</code>).
      </li>
      <li>
        <b>Resend</b>, para um domínio próprio (como @suaescola.com.br): verifique o domínio em resend.com e gere uma chave de API
        (começa com <code>re_</code>).
      </li>
      <li>
        Salve: o provedor confere o remetente sem mandar mensagem. Depois, use <b>Enviar teste</b> e veja se chegou.
      </li>
    </ol>
  );
}

function AjudaWhatsapp() {
  return (
    <>
      <ol className="canal-envio-passos">
        <li>
          Use a API oficial da Meta (WhatsApp Cloud API) com um número só da escola: um chip novo ou um fixo que receba código por
          ligação. Ele não pode estar no aplicativo WhatsApp.
        </li>
        <li>
          No app da escola em developers.facebook.com, abra <i>WhatsApp › Configuração da API</i> e copie o <b>ID do número de
          telefone</b> (não é o telefone).
        </li>
        <li>
          Gere um <b>token permanente</b> para um usuário do sistema (<i>Configurações do negócio › Usuários do sistema</i>), com as
          permissões <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code>.
        </li>
        <li>
          Crie um <b>modelo</b> da categoria Utilidade, em Português (BR), com uma variável só, <code>{"{{1}}"}</code>, no meio do
          texto: ela recebe o aviso. Depois de aprovado, informe o nome dele aqui.
        </li>
      </ol>
      <p className="panel-meta">
        Conexões não oficiais (por QR code) não funcionam aqui: elas violam os termos do WhatsApp e o número pode ser bloqueado.
      </p>
    </>
  );
}
