import { DocumentoLegal, metadadosDoDocumento } from "@/components/DocumentoLegal";

export const metadata = metadadosDoDocumento("acordo-tratamento-dados");

export default function AcordoTratamentoDadosPage() {
  return <DocumentoLegal id="acordo-tratamento-dados" />;
}
