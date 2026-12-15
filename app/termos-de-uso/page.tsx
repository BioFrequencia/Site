import { DocumentoLegal, metadadosDoDocumento } from "@/components/DocumentoLegal";

export const metadata = metadadosDoDocumento("termos-de-uso");

export default function TermosDeUsoPage() {
  return <DocumentoLegal id="termos-de-uso" />;
}
