"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Icon } from "./Icon";
import {
  CONTATO_VAZIO,
  LIMITES_CONTATO,
  enviarContato,
  validarContato,
  type CampoContato,
  type DadosContato,
} from "@/lib/contato";

/**
 * Fale com a equipe (página inicial e /contato). Público, sem login: a
 * mensagem vai para publico/contato.php e a equipe responde por e-mail.
 */
export function FormularioContato() {
  const prefixo = useId();
  const [dados, setDados] = useState<DadosContato>(CONTATO_VAZIO);
  const [erro, setErro] = useState<{ campo?: CampoContato; mensagem: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const id = (campo: string) => `${prefixo}-${campo}`;

  function mudar<C extends keyof DadosContato>(campo: C, valor: DadosContato[C]) {
    setDados((atual) => ({ ...atual, [campo]: valor }));
    if (erro?.campo === campo) setErro(null);
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const problema = validarContato(dados);
    if (problema) {
      setErro(problema);
      formulario.current?.querySelector<HTMLElement>(`#${CSS.escape(id(problema.campo))}`)?.focus();
      return;
    }
    setErro(null);
    setEnviando(true);
    const resultado = await enviarContato(dados);
    setEnviando(false);
    if (resultado.sucesso) {
      setEnviado(resultado.mensagem);
      setDados(CONTATO_VAZIO);
    } else {
      setErro({ mensagem: resultado.mensagem });
    }
  }

  if (enviado) {
    return (
      <div className="contato-enviado" role="status">
        <Icon name="checkCircle" />
        <div>
          <p className="contato-enviado-titulo">Mensagem enviada</p>
          <p>{enviado}</p>
          <button type="button" className="btn btn-sm" onClick={() => setEnviado(null)}>
            Enviar outra mensagem
          </button>
        </div>
      </div>
    );
  }

  const propsDoCampo = (campo: CampoContato) => ({
    id: id(campo),
    "aria-invalid": erro?.campo === campo ? true : undefined,
    "aria-describedby": erro?.campo === campo ? id("erro") : undefined,
  });

  return (
    <form ref={formulario} className="form-contato" onSubmit={enviar} noValidate>
      <div className="form-contato-grade">
        <div className="modal-field">
          <label htmlFor={id("nome")}>Nome</label>
          <input
            {...propsDoCampo("nome")}
            autoComplete="name"
            maxLength={LIMITES_CONTATO.nome}
            value={dados.nome}
            onChange={(e) => mudar("nome", e.target.value)}
            required
          />
        </div>
        <div className="modal-field">
          <label htmlFor={id("email")}>E-mail</label>
          <input
            {...propsDoCampo("email")}
            type="email"
            autoComplete="email"
            maxLength={LIMITES_CONTATO.email}
            value={dados.email}
            onChange={(e) => mudar("email", e.target.value)}
            required
          />
        </div>
        <div className="modal-field">
          <label htmlFor={id("telefone")}>
            Telefone <span className="opcional">(opcional)</span>
          </label>
          <input
            {...propsDoCampo("telefone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            placeholder="(11) 90000-0000"
            value={dados.telefone}
            onChange={(e) => mudar("telefone", e.target.value)}
          />
        </div>
        <div className="modal-field">
          <label htmlFor={id("escola")}>
            Escola <span className="opcional">(opcional)</span>
          </label>
          <input
            {...propsDoCampo("escola")}
            autoComplete="organization"
            maxLength={LIMITES_CONTATO.escola}
            value={dados.escola}
            onChange={(e) => mudar("escola", e.target.value)}
          />
        </div>
        <div className="modal-field form-contato-largo">
          <label htmlFor={id("cargo")}>
            Cargo <span className="opcional">(opcional)</span>
          </label>
          <input
            {...propsDoCampo("cargo")}
            autoComplete="organization-title"
            maxLength={LIMITES_CONTATO.cargo}
            placeholder="Ex.: direção, coordenação pedagógica"
            value={dados.cargo}
            onChange={(e) => mudar("cargo", e.target.value)}
          />
        </div>
        <div className="modal-field form-contato-largo">
          <label htmlFor={id("mensagem")}>Mensagem</label>
          <textarea
            {...propsDoCampo("mensagem")}
            rows={5}
            maxLength={LIMITES_CONTATO.mensagem}
            placeholder="Conte um pouco sobre a sua escola e o que gostaria de saber."
            value={dados.mensagem}
            onChange={(e) => mudar("mensagem", e.target.value)}
            required
          />
          <p className="dica-campo">
            {dados.mensagem.length}/{LIMITES_CONTATO.mensagem}
          </p>
        </div>
      </div>

      {/* Campo-armadilha para robôs: fora da tela, fora do Tab e escondido
          do leitor de tela. Quem preenche não tem a mensagem gravada. */}
      <div className="campo-armadilha" aria-hidden="true">
        <label htmlFor={id("site")}>Site</label>
        <input
          id={id("site")}
          name="site"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={dados.site}
          onChange={(e) => mudar("site", e.target.value)}
        />
      </div>

      <div className="checkbox-field form-contato-consentimento">
        <input
          {...propsDoCampo("consentimento")}
          type="checkbox"
          checked={dados.consentimento}
          onChange={(e) => mudar("consentimento", e.target.checked)}
        />
        <label htmlFor={id("consentimento")}>
          Autorizo a equipe do BioFrequência a usar estes dados só para responder a este contato, conforme a
          LGPD. Eles não são usados para outra finalidade nem repassados a terceiros.
        </label>
      </div>

      {erro && (
        <p className="field-error" id={id("erro")} role="alert">
          {erro.mensagem}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
        <Icon name="send" />
        {enviando ? "Enviando…" : "Enviar mensagem"}
      </button>
    </form>
  );
}
