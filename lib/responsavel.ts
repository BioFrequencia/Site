import type { CanalResponsavel } from "./types.ts";

// Mesmas regras da API (helpers/validacaoResponsavel.php): o site só avisa
// antes; quem decide é a API.

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Só os números do CPF, no máximo 11 - digitado ou colado com ou sem pontuação. */
export function digitosCpf(entrada: string): string {
  return entrada.replace(/\D/g, "").slice(0, 11);
}

/** Máscara enquanto digita: "529", "529.982", "529.982.247-2". */
export function mascaraCpf(digitos: string): string {
  const d = digitosCpf(digitos);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Os dois dígitos verificadores conferem e não são 11 números iguais. */
export function cpfValido(entrada: string): boolean {
  const d = entrada.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (let posicao = 9; posicao <= 10; posicao++) {
    let soma = 0;
    for (let i = 0; i < posicao; i++) soma += Number(d[i]) * (posicao + 1 - i);
    if (Number(d[posicao]) !== ((10 * soma) % 11) % 10) return false;
  }
  return true;
}

export function erroDoCpf(digitos: string): string | null {
  if (digitos.length !== 11) return "Digite os 11 números do CPF.";
  return cpfValido(digitos) ? null : "CPF inválido: confira os números.";
}

/** Só os números do telefone com DDD, no máximo 11 (um "+55" colado na frente sai). */
export function digitosTelefone(entrada: string): string {
  const d = entrada.replace(/\D/g, "");
  return (/^\s*\+55/.test(entrada) ? d.slice(2) : d).slice(0, 11);
}

/** Máscara enquanto digita: "(11) 9999", "(11) 3333-4444", "(11) 99999-0000". */
export function mascaraTelefone(digitos: string): string {
  const d = digitosTelefone(digitos);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = `(${d.slice(0, 2)}) `;
  const resto = d.slice(2);
  if (resto.length <= 4) return ddd + resto;
  const corte = d.length === 11 ? 5 : 4;
  return `${ddd}${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** Celular com DDD: 11 números e 9 logo depois do DDD. */
export function celularValido(digitos: string): boolean {
  return /^[1-9]\d9\d{8}$/.test(digitos);
}

export function emailValido(email: string): boolean {
  return EMAIL_VALIDO.test(email.trim()) && email.trim().length <= 150;
}

export interface ContatoResponsavel {
  telefone: string;
  email: string;
  canal: CanalResponsavel;
}

export type ErrosContato = Partial<Record<"telefone" | "email", string>>;

/** Telefone e e-mail conferidos para o canal escolhido: WhatsApp exige celular; e-mail exige e-mail. */
export function errosDoContato({ telefone, email, canal }: ContatoResponsavel): ErrosContato {
  const erros: ErrosContato = {};
  const precisaCelular = canal !== "email";
  if (telefone.length === 0) {
    erros.telefone = "Informe o telefone com DDD.";
  } else if (telefone.length < 10) {
    erros.telefone = "Telefone incompleto: informe o DDD e o número.";
  } else if (precisaCelular && !celularValido(telefone)) {
    erros.telefone = "Para WhatsApp, informe um celular: DDD e 9 números, começando com 9.";
  }
  const emailLimpo = email.trim();
  if (emailLimpo && !emailValido(emailLimpo)) {
    erros.email = "E-mail inválido: confira o endereço.";
  } else if (!emailLimpo && canal !== "whatsapp") {
    erros.email = "Informe o e-mail para o contato por e-mail.";
  }
  return erros;
}

/** Rótulo da escolha do canal: no Básico a escola envia cada aviso à mão (Enviar); no Pro, sai sozinho. */
export function rotuloEscolhaCanal(envioAutomatico: boolean): string {
  return envioAutomatico ? "Avisos automáticos por" : "Como a escola prefere contatar";
}
