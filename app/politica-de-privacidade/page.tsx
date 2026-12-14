import { DocumentoLegal, metadadosDoDocumento } from "@/components/DocumentoLegal";

export const metadata = metadadosDoDocumento("politica-de-privacidade");

export default function PoliticaDePrivacidadePage() {
  return <DocumentoLegal id="politica-de-privacidade" />;
}
