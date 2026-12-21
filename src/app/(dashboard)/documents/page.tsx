"use client";

import Link from "next/link";
import { Plus, Search, FileText, Download, Eye, AlertCircle, Edit3, MessageCircle, Copy } from "lucide-react";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { VeeluenPDFDocument } from "@/components/pdf/VeeluenPDFDocument";
import { motion } from "framer-motion";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useCompany } from "@/components/company/CompanyContext";

export default function DocumentsPage() {
  const { activeCompany } = useCompany();
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [selectedDocForWhatsApp, setSelectedDocForWhatsApp] = useState<any | null>(null);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [sendPdfAnexo, setSendPdfAnexo] = useState(true);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [whatsappStatus, setWhatsappStatus] = useState("OFFLINE");
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const parseValidityDays = (validityStr?: string): number => {
    if (!validityStr) return 15;
    const match = String(validityStr).match(/\d+/);
    return match ? parseInt(match[0], 10) : 15;
  };

  const getValidityBadge = (doc: any) => {
    if (doc.status === "Aprovada" || doc.status === "Aceito") return null;
    if (!doc.created_at) return null;
    const validityDays = parseValidityDays(doc.details?.validity);
    const createdMs = new Date(doc.created_at).getTime();
    if (isNaN(createdMs)) return null;
    const expiresMs = createdMs + validityDays * 24 * 60 * 60 * 1000;
    const diffDays = Math.ceil((expiresMs - Date.now()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const overdue = Math.abs(diffDays);
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
          Vencida há {overdue} {overdue === 1 ? "dia" : "dias"}
        </span>
      );
    }
    if (diffDays <= 3) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
          {diffDays === 0 ? "Vence hoje" : `Vence em ${diffDays} ${diffDays === 1 ? "dia" : "dias"}`}
        </span>
      );
    }
    return null;
  };

  const handleDuplicateDoc = async (doc: any) => {
    setDuplicatingId(doc.id);
    try {
      const currentVersion = Number(doc.version || 1);
      const nextVersion = currentVersion + 1;
      const baseTitle = String(doc.title || "Proposta").replace(/\s*\(v\d+\)\s*$/i, "").replace(/\s*\(Cópia\)\s*$/i, "").trim();
      const copyTitle = `${baseTitle} (v${nextVersion})`;
      const todayStr = new Date().toLocaleDateString("pt-BR");
      const clonedPayload = {
        ...doc,
        id: "",
        title: copyTitle,
        version: nextVersion,
        date: todayStr,
        status: "Rascunho",
        views_count: 0,
        last_viewed_at: null,
        details: doc.details
          ? { ...doc.details, title: copyTitle, status: "Rascunho" }
          : { title: copyTitle, items: [] },
      };

      const created = await apiFetch<any>("/v1/documents", {
        method: "POST",
        bodyData: {
          title: copyTitle,
          content: JSON.stringify(clonedPayload),
          status: "Rascunho",
        },
      });

      const newDoc = {
        ...clonedPayload,
        id: String(created.id),
        public_token: created.public_token,
        created_at: created.created_at || new Date().toISOString(),
        views_count: 0,
        last_viewed_at: null,
      };
      setDocuments((prev) => [newDoc, ...prev]);
    } catch (err: any) {
      alert(err?.message || "Erro ao criar nova revisão da proposta.");
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleOpenSendWhatsAppModal = async (doc: any) => {
    setSelectedDocForWhatsApp(doc);
    const docPhone = doc.details?.clientPhone || "";
    setWhatsappPhone(docPhone);
    
    // Gera link público e mensagem sugerida
    const previewUrl = `${window.location.origin}/preview/${doc.public_token || doc.id}`;
    const defaultMsg = `Olá, ${doc.client || 'Cliente'}!\n\nSegue o link para visualizar e assinar a nossa Proposta Comercial de *${doc.title}*:\n🔗 ${previewUrl}\n\nFicamos à disposição para esclarecer qualquer dúvida.`;
    setWhatsappMessage(defaultMsg);
    setSendPdfAnexo(true);
    setShowWhatsAppModal(true);
    
    try {
      const res = await apiFetch<any>("/api/status");
      setWhatsappStatus(res.status);
    } catch (e) {
      setWhatsappStatus("OFFLINE");
    }
  };

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocForWhatsApp) return;
    if (!whatsappPhone.trim()) {
      alert("Por favor, preencha o número de telefone.");
      return;
    }

    setIsSendingWhatsApp(true);
    try {
      await apiFetch(`/v1/documents/${selectedDocForWhatsApp.id}/send-whatsapp`, {
        method: "POST",
        bodyData: {
          to: whatsappPhone,
          text: whatsappMessage,
          sendPdf: sendPdfAnexo
        }
      });
      alert("Proposta enviada com sucesso via WhatsApp!");
      setShowWhatsAppModal(false);
      
      // Sincroniza status para 'Enviada' localmente se era rascunho
      setDocuments(prev => prev.map(d => 
        d.id === selectedDocForWhatsApp.id 
          ? { ...d, status: d.status === 'Rascunho' ? 'Enviada' : d.status } 
          : d
      ));
    } catch (err: any) {
      alert(err.message || "Erro ao enviar proposta via WhatsApp.");
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      setIsAdmin(storedRole === "admin");
    }

    async function loadData() {
      setIsLoading(true);
      setError("");
      try {
        const response = await apiFetch<any[]>("/v1/documents");
        const mappedDocs = response.map(item => {
          try {
            const parsed = JSON.parse(item.content);
            return {
              ...parsed,
              id: String(item.id),
              public_token: item.public_token,
              created_at: item.created_at || null,
              version: Number(parsed.version || 1),
              views_count: Number(item.views_count || 0),
              last_viewed_at: item.last_viewed_at || null,
            };
          } catch (e) {
            return {
              id: String(item.id),
              public_token: item.public_token,
              created_at: item.created_at || null,
              version: 1,
              views_count: Number(item.views_count || 0),
              last_viewed_at: item.last_viewed_at || null,
              title: item.title,
              client: "Desconhecido",
              type: "Orçamento",
              service: "ETE",
              value: "R$ 0,00",
              date: new Date(item.created_at || Date.now()).toLocaleDateString("pt-BR"),
              status: "Rascunho",
              details: { title: item.title, items: [] }
            };
          }
        });
        setDocuments(mappedDocs);
      } catch (err: any) {
        setError("Erro ao carregar documentos do servidor. Carregando dados locais...");
        const storedDocs = typeof window !== 'undefined' ? localStorage.getItem('documents') : null;
        if (storedDocs) {
          setDocuments(JSON.parse(storedDocs));
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const statusColors: Record<string, string> = {
    "Aprovada": "bg-emerald-50 text-emerald-700 border border-emerald-200",
    "Em Análise": "bg-amber-50 text-amber-700 border border-amber-200",
    "Enviada": "bg-blue-50 text-blue-700 border border-blue-200",
    "Rascunho": "bg-slate-100 text-slate-600 border border-slate-200",
  };

  const typeColors: Record<string, string> = {
    "Orçamento": "bg-violet-50 text-violet-700",
    "Proposta Técnica": "bg-sky-50 text-sky-700",
    "Relatório": "bg-orange-50 text-orange-700",
  };

  const getDocCompanyName = (d: any): string =>
    d.company || d.details?.company || "Veeluen Solutions";

  const filtered = documents.filter(d => {
    const matchesSearch =
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.client.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (showAllCompanies) return true;
    return getDocCompanyName(d).toLowerCase() === activeCompany.name.toLowerCase();
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Documentos</h1>
          <p className="text-slate-500 mt-1 font-medium">{documents.length} documentos gerados no sistema.</p>
        </div>
        <div className="relative">
          <button
            onClick={() => setShowCreateDropdown(!showCreateDropdown)}
            className="flex items-center gap-2 px-6 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 text-sm cursor-pointer"
          >
            <Plus size={18} />
            Novo Documento
          </button>
          
          {showCreateDropdown && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-20 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
              <Link
                href="/documents/new"
                onClick={() => setShowCreateDropdown(false)}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#fdfbf7] hover:text-[#0a192f] transition-all"
              >
                📝 Proposta Padrão
              </Link>
              <Link
                href="/documents/new-solar"
                onClick={() => setShowCreateDropdown(false)}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#fdfbf7] hover:text-[#0a192f] transition-all"
              >
                ☀️ Energia Solar / Usina Fotovoltaica
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200 w-full max-w-md shadow-sm">
          <Search size={18} className="text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por título ou cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent border-none focus:outline-none text-sm font-medium text-slate-700 placeholder:text-slate-400"
          />
        </div>

        <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setShowAllCompanies(false)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              !showAllCompanies
                ? "bg-[#0a192f] text-[#d4a373]"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {activeCompany.name}
          </button>
          <button
            type="button"
            onClick={() => setShowAllCompanies(true)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              showAllCompanies
                ? "bg-[#0a192f] text-[#d4a373]"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Todas ({documents.length})
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Documento</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Tipo</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Valor</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Data</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Status</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.map((doc, i) => (
              <motion.tr key={doc.id} className="glass-card hover:bg-[#fdfbf7] transition-colors" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, delay: i * 0.05 }}>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#fdfbf7] border border-[#b07d3b]/20 text-[#b07d3b] flex items-center justify-center">
                      <FileText size={18} />
                    </div>
                    <div>
                      <p className="font-bold text-[#0a192f]">{doc.title}</p>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">{doc.client}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${typeColors[doc.type] || "bg-slate-100"}`}>
                      {doc.type}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">{doc.service}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="font-black text-[#0a192f] text-base">{doc.value}</span>
                </td>
                <td className="px-6 py-4">
                  <span className="text-slate-600 font-semibold">{doc.date}</span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-col items-start gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${statusColors[doc.status]}`}>
                        {doc.status}
                      </span>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                        v{doc.version || 1}
                      </span>
                    </div>
                    {getValidityBadge(doc)}
                    {doc.views_count > 0 && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full"
                        title={
                          doc.last_viewed_at
                            ? `Última visualização: ${new Date(doc.last_viewed_at).toLocaleString("pt-BR")}`
                            : "Visualizada pelo cliente"
                        }
                      >
                        <Eye size={11} />
                        {doc.views_count} {doc.views_count === 1 ? "visualização" : "visualizações"}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="p-2 text-slate-400 hover:text-[#0a192f] hover:bg-slate-100 rounded-lg transition-all"
                      title="Visualizar"
                    >
                      <Eye size={16} />
                    </Link>
                    {isAdmin && (
                      <Link
                        href={`/documents/${doc.id}?edit=true`}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                        title="Editar"
                      >
                        <Edit3 size={16} />
                      </Link>
                    )}
                    <button 
                      onClick={() => handleDuplicateDoc(doc)}
                      disabled={duplicatingId === doc.id}
                      className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all disabled:opacity-50 cursor-pointer" 
                      title="Criar Nova Revisão (v2, v3...)"
                    >
                      <Copy size={16} />
                    </button>
                    <button 
                      onClick={() => handleOpenSendWhatsAppModal(doc)}
                      className="p-2 text-slate-400 hover:text-green-600 hover:bg-slate-50 rounded-lg transition-all" 
                      title="Enviar via WhatsApp"
                    >
                      <MessageCircle size={16} />
                    </button>
                    <PDFDownloadLink document={<VeeluenPDFDocument data={doc} />} fileName={`${doc.title}.pdf`}>
                      {({ loading }) => (
                        <button className="p-2 text-slate-400 hover:text-[#b07d3b] hover:bg-[#fdfbf7] rounded-lg transition-all" title="Baixar PDF" disabled={loading}>
                          <Download size={16} />
                        </button>
                      )}
                    </PDFDownloadLink>
                  </div>
                </td>
                </motion.tr>
              ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-16 text-center text-slate-400 font-medium">
            <FileText className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            Nenhum documento encontrado.
          </div>
        )}
      </div>

      {/* ===== MODAL DE ENVIO VIA WHATSAPP ===== */}
      {showWhatsAppModal && selectedDocForWhatsApp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] border border-slate-100 shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 text-left">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-[10px] font-black text-green-600 uppercase tracking-widest block mb-0.5">WhatsApp Integrado</span>
                <h2 className="text-[#0a192f] font-black text-lg">Enviar Proposta Comercial</h2>
              </div>
              <button 
                onClick={() => setShowWhatsAppModal(false)}
                className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <div className="mb-4">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Status da Conexão</span>
              {whatsappStatus === "CONNECTED" ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-green-50 text-green-700 border border-green-200/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                  WhatsApp Conectado
                </span>
              ) : (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-red-700 uppercase mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                    WhatsApp Desconectado
                  </span>
                  <p className="text-[11px] text-red-600/90 font-medium">Acesse a central do Veeluen Live na aba QR Code para conectar a instância do WhatsApp antes de enviar.</p>
                </div>
              )}
            </div>

            {whatsappStatus === "CONNECTED" ? (
              <form onSubmit={handleSendWhatsApp} className="space-y-4">
                <div>
                  <label className="text-xs font-black text-slate-500 block mb-1">WhatsApp do Cliente (com DDD)</label>
                  <input
                     type="text"
                     required
                     value={whatsappPhone}
                     onChange={(e) => setWhatsappPhone(e.target.value)}
                     placeholder="Ex: 5511999999999"
                     className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-green-500 bg-white text-slate-700"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-slate-500 block mb-1">Mensagem de Envio</label>
                  <textarea
                    required
                    rows={5}
                    value={whatsappMessage}
                    onChange={(e) => setWhatsappMessage(e.target.value)}
                    placeholder="Escreva a mensagem..."
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-green-500 bg-white text-slate-700 leading-relaxed resize-none"
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl">
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-700">Anexar Documento PDF</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Envia o PDF gerado pelo sistema</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={sendPdfAnexo}
                    onChange={(e) => setSendPdfAnexo(e.target.checked)}
                    className="w-4 h-4 text-green-600 border-slate-300 rounded focus:ring-green-500 accent-green-600 cursor-pointer"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isSendingWhatsApp}
                    className="flex-1 py-3 font-bold bg-green-600 hover:bg-green-700 text-white rounded-xl transition-all shadow-md text-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-70"
                  >
                    {isSendingWhatsApp ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : null}
                    {isSendingWhatsApp ? "Enviando..." : "Enviar Mensagem"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWhatsAppModal(false)}
                    className="px-5 py-3 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold rounded-xl transition-all text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWhatsAppModal(false)}
                  className="px-5 py-3 bg-[#0a192f] text-white font-bold rounded-xl transition-all text-xs cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
