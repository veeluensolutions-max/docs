"use client";

import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer, MessageCircle } from "lucide-react";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { WhatsAppSendModal } from "@/components/documents/WhatsAppSendModal";

// Dynamically import PDF components (client‑only to avoid SSR issues)
const BlobProvider = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.BlobProvider),
  { ssr: false }
);

const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

import { VeeluenPDFDocument } from "@/components/pdf/VeeluenPDFDocument";

export default function DocumentPreviewPage() {
  const params = useParams();
  const id = params?.id as string;

  const [mounted, setMounted] = useState(false);
  const [documentData, setDocumentData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!id) return;
    async function loadDocument() {
      setIsLoading(true);
      setError("");
      try {
        const item = await apiFetch(`/v1/documents/${id}`);
        console.log('Document fetched:', item);
        try {
          const parsed = JSON.parse(item.content);
          console.log('Parsed content:', parsed);
          setDocumentData({
            ...parsed,
            id: String(item.id),
          });
        } catch (e) {
          console.warn('Failed to parse JSON content, using fallback');
          // fallback if content is not JSON
          setDocumentData({
            id: String(item.id),
            title: item.title,
            client: "Desconhecido",
            type: "Orçamento",
            service: "ETE",
            value: "R$ 0,00",
            date: new Date(item.created_at || Date.now()).toLocaleDateString("pt-BR"),
            status: "Rascunho",
            details: {
              title: item.title,
              type: "Orçamento",
              service: "ETE",
              objective: "",
              scope: "",
              activities: [],
              deadline: "",
              validity: "30 dias",
              paymentTerms: "",
              observations: "",
              items: []
            }
          });
        }
      } catch (err: any) {
        setError("Erro ao carregar o documento do servidor.");
        console.error('Fetch error:', err);
      } finally {
        setIsLoading(false);
        console.log('Loading finished');
      }
    }
    loadDocument();
  }, [id]);

  if (isLoading || !mounted) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#fdfbf7] gap-4">
        <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm">Carregando visualização do PDF...</p>
      </div>
    );
  }

  if (error || !documentData) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#fdfbf7] gap-4 p-6 text-center">
        <p className="text-xl font-bold text-red-600">{error || "Documento não encontrado."}</p>
        <Link href="/documents" className="px-6 py-2.5 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-md">
          Voltar para Documentos
        </Link>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#fdfbf7] overflow-hidden">
      {/* Top Bar */}
      <div className="shrink-0 h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shadow-sm z-10">
        <div className="flex items-center gap-4">
          <Link href={`/documents/${id}`} className="p-2 text-slate-400 hover:text-[#0a192f] rounded-xl hover:bg-slate-100 transition-all">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="font-black text-[#0a192f] text-base leading-tight">{documentData.title}</h1>
            <p className="text-xs font-medium text-slate-400">Nº {documentData.id} • {documentData.client}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-all cursor-pointer"
            onClick={() => setShowWhatsAppModal(true)}
          >
            <MessageCircle size={16} />
            Enviar por WhatsApp
          </button>

          <button
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 hover:text-[#0a192f] border border-slate-200 rounded-xl hover:bg-slate-50 transition-all cursor-pointer"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Imprimir
          </button>

          {mounted && (
            <PDFDownloadLink
              document={<VeeluenPDFDocument data={documentData} />}
              fileName={`Veeluen-${documentData.id}.pdf`}
            >
              {({ loading }) => (
                <button
                  className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-[#0a192f] text-[#d4a373] rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 disabled:opacity-60 cursor-pointer"
                  disabled={loading}
                >
                  <Download size={16} />
                  {loading ? "Gerando PDF..." : "Baixar PDF"}
                </button>
              )}
            </PDFDownloadLink>
          )}
        </div>
      </div>

      {/* PDF Viewer using BlobProvider + iframe to bypass SSR/PDFViewer su issue */}
      <div className="flex-1 overflow-hidden">
        {mounted && documentData ? (
          <BlobProvider document={<VeeluenPDFDocument data={documentData} />}>
            {({ blob, url, loading, error: pdfError }) => {
              if (loading || !url) {
                return (
                  <div className="flex flex-col items-center justify-center h-full gap-3">
                    <div className="w-8 h-8 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-medium text-sm">Gerando visualização...</p>
                  </div>
                );
              }
              if (pdfError) {
                return (
                  <div className="flex items-center justify-center h-full text-red-600 font-bold">
                    Erro ao renderizar a visualização do PDF.
                  </div>
                );
              }
              return (
                <iframe
                  src={url}
                  className="w-full h-full border-0"
                  title="PDF Preview"
                />
              );
            }}
          </BlobProvider>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-500">
            Dados do documento indisponíveis para visualização.
          </div>
        )}
      </div>
      <WhatsAppSendModal
        isOpen={showWhatsAppModal}
        onClose={() => setShowWhatsAppModal(false)}
        documentData={documentData}
      />
    </div>
  );
}
