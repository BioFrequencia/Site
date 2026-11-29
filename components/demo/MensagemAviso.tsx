import { Icon } from "@/components/Icon";
import { formatarData } from "@/lib/format";
import type { AlunoDemo, AvisoDemo, TipoRegistroDemo } from "@/lib/demo";

export const NOME_TIPO: Record<TipoRegistroDemo, string> = {
  atraso: "Entrada atrasada",
  saida: "Saída antecipada",
};

/** A mensagem que a família receberia - mostrada, nunca enviada. */
export function MensagemAviso({ aviso, aluno }: { aviso: AvisoDemo; aluno?: AlunoDemo }) {
  return (
    <div className="demo-mensagem">
      <div className="demo-mensagem-topo">
        <span className="amostra-canal">
          <Icon name={aviso.canal === "whatsapp" ? "smartphone" : "mail"} />
          {aviso.canal === "whatsapp" ? "WhatsApp" : "E-mail"} para {aviso.para}
        </span>
        <span className="badge badge--neutral">Não enviado · demonstração</span>
      </div>
      <p>{aviso.texto}</p>
      <span className="panel-meta">
        {aviso.tipo === "limite" ? "Aviso de limite" : `Aviso de ${NOME_TIPO[aviso.tipoRegistro].toLowerCase()}`}
        {aluno ? ` · ${aluno.nome}` : ""} · {formatarData(aviso.data)} às {aviso.hora}
      </span>
    </div>
  );
}
