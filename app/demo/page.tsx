import type { Metadata } from "next";
import { DemoInterativa } from "@/components/demo/DemoInterativa";

export const metadata: Metadata = {
  title: "Demonstração — BioFrequência",
  description:
    "Experimente o BioFrequência numa escola fictícia: registre uma entrada atrasada, veja o alerta e a mensagem que a família receberia. Nada é salvo nem enviado.",
};

// Tudo aqui é fictício e fica só na memória do navegador: esta rota não
// pode importar lib/api, lib/auth, lib/sessao nem lib/config (eslint.config.mjs).
export default function DemoPage() {
  return <DemoInterativa />;
}
