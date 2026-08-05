"use client";

import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { ArrowLeft, Download, FileText, User, Calendar, Clock, DollarSign, CheckCircle, AlertCircle, Edit3, Save, X, Plus, Trash2, Share2, Link2, MessageCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import dynamic from "next/dynamic";

import { VeeluenPDFDocument } from "@/components/pdf/VeeluenPDFDocument";

const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

const statusColors: Record<string, string> = {
  "Aprovada": "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Em Análise": "bg-amber-50 text-amber-700 border border-amber-200",
  "Enviada": "bg-blue-50 text-blue-700 border border-blue-200",
  "Rascunho": "bg-slate-100 text-slate-600 border border-slate-200",
};

const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function DocumentDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = params?.id as string;
  const shouldEdit = searchParams?.get("edit") === "true";

  const [document, setDocument] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // WhatsApp States
  const [whatsappStatus, setWhatsappStatus] = useState<string>("OFFLINE");
  const [isCheckingWhatsapp, setIsCheckingWhatsapp] = useState<boolean>(true);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState<boolean>(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [isCheckingQr, setIsCheckingQr] = useState<boolean>(false);

  const [showWhatsAppModal, setShowWhatsAppModal] = useState<boolean>(false);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [sendPdfAnexo, setSendPdfAnexo] = useState(true);

  // Proposal Edit States
  const [isEditingDoc, setIsEditingDoc] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editObjective, setEditObjective] = useState("");
  const [editScope, setEditScope] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editValidity, setEditValidity] = useState("");
  const [editPaymentTerms, setEditPaymentTerms] = useState("");
  const [editObservations, setEditObservations] = useState("");
  const [editItems, setEditItems] = useState<any[]>([]);
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  // Client Details Edit States
  const [editClientName, setEditClientName] = useState("");
  const [editClientContact, setEditClientContact] = useState("");
  const [editClientEmail, setEditClientEmail] = useState("");
  const [editClientPhone, setEditClientPhone] = useState("");
  const [editClientAddress, setEditClientAddress] = useState("");
  const [editClientCnpj, setEditClientCnpj] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      setIsAdmin(storedRole === "admin");
    }

    if (!id) return;
    async function loadDocument() {
      setIsLoading(true);
      setError("");
      try {
        const item = await apiFetch(`/v1/documents/${id}`);
        try {
          const parsed = JSON.parse(item.content);
          setDocument({
            ...parsed,
            id: String(item.id),
            public_token: item.public_token,
            client_id: item.client_id,
          });
        } catch (e) {
          // fallback if content is not JSON
          setDocument({
            id: String(item.id),
            title: item.title,
            client: "Desconhecido",
            type: "Orçamento",
            service: "ETE",
            value: "R$ 0,00",
            date: new Date(item.created_at || Date.now()).toLocaleDateString("pt-BR"),
            status: "Rascunho",
            public_token: item.public_token,
            client_id: item.client_id,
            details: {
              title: item.title,
              type: "Orçamento",
              service: "ETE",
              clientId: "",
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
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDocument();
  }, [id]);

  const checkWhatsappStatus = async () => {
    try {
      const data = await apiFetch("/api/status");
      setWhatsappStatus(data.status);
      return data.status;
    } catch (e) {
      console.error("Erro ao carregar status do WhatsApp:", e);
      return "OFFLINE";
    }
  };

  useEffect(() => {
    if (id) {
      checkWhatsappStatus().finally(() => setIsCheckingWhatsapp(false));
    }
  }, [id]);

  // Polling for QR Code connection modal
  useEffect(() => {
    let intervalId: any;
    if (showQrModal) {
      setIsCheckingQr(true);
      setQrCode(null);

      const fetchQr = async () => {
        try {
          const currentStatus = await checkWhatsappStatus();
          if (currentStatus === "CONNECTED") {
            setShowQrModal(false);
            alert("WhatsApp conectado com sucesso!");
            return;
          }
          const data = await apiFetch("/api/qr");
          if (data && data.qr) {
            setQrCode(data.qr);
          }
        } catch (err) {
          console.error("Erro ao buscar QR Code:", err);
        } finally {
          setIsCheckingQr(false);
        }
      };

      fetchQr();
      intervalId = setInterval(fetchQr, 5000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [showQrModal]);

  const handleSendDirectWhatsApp = async () => {
    if (!document) return;
    const phone = document.details?.clientPhone || "";
    setWhatsappPhone(phone);
    
    const previewUrl = `${window.location.origin}/preview/${document.public_token || document.id}`;
    const defaultMsg = `Olá, ${document.client || 'Cliente'}!\n\nSegue o link para visualizar e assinar a nossa Proposta Comercial de *${document.title}*:\n🔗 ${previewUrl}\n\nFicamos à disposição para esclarecer qualquer dúvida.`;
    setWhatsappMessage(defaultMsg);
    setSendPdfAnexo(true);
    setShowWhatsAppModal(true);
  };

  const handleConfirmSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!document) return;
    if (!whatsappPhone.trim()) {
      alert("Por favor, preencha o número de telefone.");
      return;
    }

    setIsSendingWhatsApp(true);
    try {
      await apiFetch(`/v1/documents/${document.id}/send-whatsapp`, {
        method: "POST",
        bodyData: {
          to: whatsappPhone,
          text: whatsappMessage,
          sendPdf: sendPdfAnexo
        }
      });
      alert("Proposta enviada com sucesso via WhatsApp!");
      setShowWhatsAppModal(false);
      
      // Atualiza o status do documento localmente
      setDocument((prev: any) => prev ? { ...prev, status: prev.status === 'Rascunho' ? 'Enviada' : prev.status } : null);
    } catch (err: any) {
      alert(err.message || "Erro ao enviar proposta via WhatsApp.");
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  const handleDisconnectWhatsapp = async () => {
    if (!confirm("Deseja realmente desconectar a instância de WhatsApp do sistema?")) {
      return;
    }
    try {
      await apiFetch("/api/logout", { method: "POST" });
      setWhatsappStatus("OFFLINE");
      setQrCode(null);
      alert("WhatsApp desconectado.");
    } catch (err: any) {
      alert(err.message || "Erro ao desconectar WhatsApp.");
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setIsUpdatingStatus(true);
    try {
      const updatedDoc = {
        ...document,
        status: newStatus,
      };
      
      await apiFetch(`/v1/documents/${id}`, {
        method: "PUT",
        bodyData: {
          content: JSON.stringify(updatedDoc),
          title: document.title,
        },
      });
      
      setDocument(updatedDoc);
    } catch (err) {
      alert("Erro ao atualizar o status do documento.");
      console.error(err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleStartEdit = () => {
    const details = document.details || {};
    setEditTitle(document.title);
    setEditObjective(details.objective || "");
    setEditScope(details.scope || "");
    setEditDeadline(details.deadline || "");
    setEditValidity(details.validity || "30 dias");
    setEditPaymentTerms(details.paymentTerms || "");
    setEditObservations(details.observations || "");
    setEditItems(details.items || []);

    setEditClientName(details.clientName || document.client || "");
    setEditClientContact(details.clientContact || "");
    setEditClientEmail(details.clientEmail || "");
    setEditClientPhone(details.clientPhone || "");
    setEditClientAddress(details.clientAddress || "");
    setEditClientCnpj(details.clientCnpj || "");

    setIsEditingDoc(true);
  };

  const handleSaveDoc = async () => {
    if (!editTitle.trim()) {
      alert("O título da proposta é obrigatório.");
      return;
    }
    setIsSavingDoc(true);
    try {
      const updatedItems = editItems.map(item => ({
        ...item,
        total: Number(item.quantity || 0) * Number(item.unitValue || 0)
      }));

      const newTotalValue = updatedItems.reduce((s, i) => s + i.total, 0);
      const newTotalCurrency = newTotalValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

      const updatedDoc = {
        ...document,
        title: editTitle,
        client: editClientName,
        value: newTotalCurrency,
        details: {
          ...document.details,
          title: editTitle,
          objective: editObjective,
          scope: editScope,
          deadline: editDeadline,
          validity: editValidity,
          paymentTerms: editPaymentTerms,
          observations: editObservations,
          items: updatedItems,
          clientName: editClientName,
          clientContact: editClientContact,
          clientEmail: editClientEmail,
          clientPhone: editClientPhone,
          clientAddress: editClientAddress,
          clientCnpj: editClientCnpj,
        }
      };

      await apiFetch(`/v1/documents/${id}`, {
        method: "PUT",
        bodyData: {
          content: JSON.stringify(updatedDoc),
          title: editTitle,
        },
      });

      setDocument(updatedDoc);
      setIsEditingDoc(false);
    } catch (err: any) {
      alert(err.message || "Erro ao salvar alterações da proposta.");
    } finally {
      setIsSavingDoc(false);
    }
  };

  useEffect(() => {
    if (document && shouldEdit && isAdmin && !isEditingDoc) {
      handleStartEdit();
    }
  }, [document, shouldEdit, isAdmin, isEditingDoc]);

  const updateEditItem = (idx: number, key: string, val: any) => {
    setEditItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [key]: val };
      updated.total = Number(updated.quantity || 0) * Number(updated.unitValue || 0);
      return updated;
    }));
  };

  const addEditItem = () => {
    setEditItems(prev => [...prev, { description: "", quantity: 1, unit: "Serv.", unitValue: 0, total: 0 }]);
  };

  const removeEditItem = (idx: number) => {
    setEditItems(prev => prev.filter((_, i) => i !== idx));
  };

  // handleDownload was removed since we now use dynamic React PDF Download Links

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm">Carregando detalhes do documento...</p>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/documents" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-xl font-bold text-[#0a192f]">Voltar</h1>
        </div>
        <div className="p-6 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-3 max-w-xl">
          <AlertCircle size={20} className="shrink-0" />
          <span className="font-semibold">{error || "Documento não encontrado."}</span>
        </div>
      </div>
    );
  }

  const details = document.details || {};
  const activities = details.activities || [];
  const items = isEditingDoc ? editItems : (details.items || []);
  const totalValue = items.reduce((s: number, i: any) => s + (i.total || 0), 0);

  const fieldCls = "w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white transition-all text-slate-700";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl relative">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 flex-1">
          <Link href="/documents" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all mt-1">
            <ArrowLeft size={20} />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1">
              <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Nº {document.id}</span>
              
              {/* Status Selector Dropdown */}
              <select
                value={document.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={isUpdatingStatus}
                className={`px-3 py-1 rounded-full text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 cursor-pointer border ${statusColors[document.status] || "bg-slate-100"} transition-all`}
              >
                <option value="Rascunho">Rascunho</option>
                <option value="Enviada">Enviada</option>
                <option value="Em Análise">Em Análise</option>
                {isAdmin && <option value="Aprovada">Aprovada</option>}
              </select>
              {isUpdatingStatus && (
                <div className="w-3.5 h-3.5 border-2 border-[#b07d3b] border-t-transparent rounded-full animate-spin"></div>
              )}
            </div>
            
            {/* Title Editing */}
            {isEditingDoc ? (
              <div className="max-w-xl mt-1.5">
                <input 
                  type="text" 
                  value={editTitle} 
                  onChange={(e) => setEditTitle(e.target.value)} 
                  className="w-full px-4 py-2 border-2 border-[#b07d3b]/30 rounded-xl text-lg font-bold focus:outline-none focus:border-[#b07d3b]"
                />
              </div>
            ) : (
              <h1 className="text-2xl font-black text-[#0a192f] tracking-tight truncate">{document.title}</h1>
            )}
            
            <p className="text-slate-500 font-medium mt-1">
              {document.type} · {document.service}
              {document.client_id && (
                <span className="text-[#b07d3b] font-bold">
                  {" · Criada por: " + (document.client_id.split('@')[0].charAt(0).toUpperCase() + document.client_id.split('@')[0].slice(1))}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-3 shrink-0">
          
          {/* Admin Edit Controls */}
          {isAdmin && (
            isEditingDoc ? (
              <>
                <button 
                  onClick={handleSaveDoc}
                  disabled={isSavingDoc}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all shadow-md text-xs cursor-pointer"
                >
                  <Save size={14} /> {isSavingDoc ? "Salvando..." : "Salvar"}
                </button>
                <button 
                  onClick={() => setIsEditingDoc(false)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold rounded-xl transition-all text-xs cursor-pointer"
                >
                  <X size={14} /> Cancelar
                </button>
              </>
            ) : (
              <button 
                onClick={() => {
                  if (document.service === "Energia Solar / Usina Fotovoltaica") {
                    router.push(`/documents/new-solar?edit=${document.id}`);
                  } else {
                    handleStartEdit();
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:text-[#0a192f] hover:border-slate-300 font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                <Edit3 size={14} /> Editar Proposta
              </button>
            )
          )}

          {!isEditingDoc && (
            <div className="flex items-center gap-2">
              <Link 
                href={`/documents/${id}/preview`}
                target="_blank"
                className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 hover:text-[#0a192f] hover:border-slate-300 font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                Visualizar PDF
              </Link>
              <PDFDownloadLink
                document={<VeeluenPDFDocument data={document} />}
                fileName={`Veeluen-${document.id}.pdf`}
              >
                {({ loading }) => (
                  <button 
                    disabled={loading}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 text-sm cursor-pointer disabled:opacity-60" 
                  >
                    <Download size={16} /> {loading ? "Gerando PDF..." : "Baixar PDF"}
                  </button>
                )}
              </PDFDownloadLink>
            </div>
          )}
        </div>
      </div>

      {/* Meta cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: User, label: "Cliente", value: document.client || "Não informado" },
          { icon: Calendar, label: "Data de Emissão", value: document.date },
          { 
            icon: Clock, 
            label: "Validade", 
            value: isEditingDoc ? (
              <input 
                type="text" 
                value={editValidity} 
                onChange={(e) => setEditValidity(e.target.value)} 
                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-bold"
              />
            ) : (details.validity || "30 dias") 
          },
          { icon: DollarSign, label: "Valor Total", value: isEditingDoc ? formatCurrency(totalValue) : (document.value || formatCurrency(totalValue)) },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between min-h-[85px]">
            <div className="flex items-center gap-2 mb-2">
              <Icon size={14} className="text-[#b07d3b]" />
              <span className="text-xs font-black text-slate-400 uppercase tracking-wider">{label}</span>
            </div>
            <div className="font-bold text-[#0a192f] text-sm leading-snug">{value}</div>
          </div>
        ))}
      </div>

      {/* Envio / Link de Assinatura do Cliente */}
      {!isEditingDoc && document.public_token && (
        <div className="bg-[#fdfbf7] p-6 rounded-2xl border-2 border-[#b07d3b]/20 shadow-sm space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <Share2 size={16} className="text-[#b07d3b]" />
                Enviar para Assinatura do Cliente
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Envie o link seguro abaixo para o cliente visualizar a proposta e realizar a assinatura/aceite digital.
              </p>
            </div>
            
            <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${
              document.status === "Aceito" 
                ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                : "bg-amber-50 text-amber-700 border-amber-200"
            }`}>
              {document.status === "Aceito" ? "Assinado" : "Aguardando Assinatura"}
            </span>
          </div>

          {/* Secure Link Input */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <input
              type="text"
              readOnly
              value={typeof window !== "undefined" ? `${window.location.origin}/preview/${document.public_token}` : ""}
              className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none text-slate-600 select-all"
            />
            
            <button
              onClick={() => {
                const url = `${window.location.origin}/preview/${document.public_token}`;
                navigator.clipboard.writeText(url);
                alert("Link de assinatura copiado para a área de transferência!");
              }}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 hover:text-[#0a192f] font-bold rounded-xl transition-all text-xs cursor-pointer shadow-xs"
              title="Copiar Link"
            >
              <Link2 size={14} />
              Copiar Link
            </button>
          </div>

          {/* Integrated WhatsApp Bot section */}
          <div className="border-t border-slate-100 pt-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-black text-slate-400 uppercase tracking-widest">WhatsApp do Sistema</span>
              {isCheckingWhatsapp ? (
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-bold">
                  <div className="w-2.5 h-2.5 border border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                  Verificando status...
                </span>
              ) : whatsappStatus === "CONNECTED" ? (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                    Conectado
                  </span>
                  <button 
                    onClick={handleDisconnectWhatsapp}
                    className="text-[10px] font-extrabold text-red-500 hover:text-red-700 transition-colors uppercase cursor-pointer"
                  >
                    (Desconectar)
                  </button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                  Desconectado
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {/* If connected: option to send directly via System Bot */}
              {!isCheckingWhatsapp && whatsappStatus === "CONNECTED" && (
                <button
                  onClick={handleSendDirectWhatsApp}
                  disabled={isSendingWhatsApp}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0a192f] hover:bg-[#13233e] text-[#d4a373] font-bold rounded-xl transition-all text-xs cursor-pointer shadow-md disabled:opacity-75"
                  title="Enviar proposta automaticamente pelo bot de WhatsApp"
                >
                  {isSendingWhatsApp ? (
                    <div className="w-3.5 h-3.5 border-2 border-[#d4a373] border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <MessageCircle size={14} />
                  )}
                  {isSendingWhatsApp ? "Enviando..." : "Enviar via Bot do Sistema"}
                </button>
              )}

              {/* If disconnected: option to connect */}
              {!isCheckingWhatsapp && whatsappStatus !== "CONNECTED" && (
                <button
                  onClick={() => setShowQrModal(true)}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-[#b07d3b]/30 hover:border-[#b07d3b] text-[#b07d3b] font-bold rounded-xl transition-all text-xs cursor-pointer shadow-xs"
                >
                  <Plus size={14} />
                  Conectar WhatsApp
                </button>
              )}

              {/* Manual WhatsApp Web Fallback */}
              <button
                onClick={() => {
                  const url = `${window.location.origin}/preview/${document.public_token}`;
                  const phone = details.clientPhone || "";
                  const cleanPhone = phone.replace(/\D/g, "");
                  const formattedPhone = cleanPhone.length === 11 && !cleanPhone.startsWith("55") ? "55" + cleanPhone : cleanPhone;
                  const message = `Olá! Segue o link para visualizar e assinar a sua Proposta Comercial: ${url}`;
                  const waUrl = formattedPhone 
                    ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
                    : `https://wa.me/?text=${encodeURIComponent(message)}`;
                  window.open(waUrl, "_blank");
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all text-xs cursor-pointer shadow-xs"
                title="Abrir WhatsApp Web manualmente"
              >
                <MessageCircle size={14} />
                WhatsApp Web
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Connection Modal */}
      {showQrModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-100 shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-[#0a192f] font-black text-base uppercase tracking-wider flex items-center gap-2">
                <MessageCircle size={18} className="text-[#b07d3b]" />
                Conectar WhatsApp do Sistema
              </h2>
              <button 
                onClick={() => setShowQrModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-50 transition-all cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center py-4 space-y-4">
              {whatsappStatus === "CONNECTED" ? (
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                    <CheckCircle size={24} />
                  </div>
                  <p className="text-sm font-bold text-[#0a192f]">WhatsApp Conectado com Sucesso!</p>
                  <p className="text-xs text-slate-400 font-medium">Aguarde, fechando janela...</p>
                </div>
              ) : whatsappStatus === "STARTING" || isCheckingQr ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-8 h-8 border-3 border-[#b07d3b] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs font-bold text-[#0a192f]">Iniciando servidor do WhatsApp...</p>
                  <p className="text-[10px] text-slate-400 font-medium">Isso pode levar de 5 a 15 segundos. Aguarde.</p>
                </div>
              ) : qrCode ? (
                <div className="space-y-4 text-center">
                  <div className="p-3 bg-white border border-slate-200 rounded-xl inline-block shadow-sm">
                    <img 
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCode)}`}
                      alt="WhatsApp QR Code"
                      width={200}
                      height={200}
                      className="mx-auto"
                    />
                  </div>
                  <div className="text-left space-y-2 max-w-xs mx-auto">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Como Conectar:</p>
                    <ol className="list-decimal pl-4 text-[11px] text-slate-600 font-medium space-y-1">
                      <li>Abra o WhatsApp no seu aparelho celular.</li>
                      <li>Toque em <strong className="text-[#0a192f]">Configurações / Menu</strong> e selecione <strong className="text-[#0a192f]">Aparelhos Conectados</strong>.</li>
                      <li>Toque em <strong className="text-[#0a192f]">Conectar um Aparelho</strong>.</li>
                      <li>Aponte a câmera do seu celular para este QR Code.</li>
                    </ol>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 space-y-3">
                  <div className="w-8 h-8 border-3 border-slate-300 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs font-bold text-slate-500">Aguardando geração do QR Code...</p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Informações do Cliente */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest">Informações do Cliente</h2>
        
        {isEditingDoc ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-[#0a192f] block mb-1">Nome da Empresa</label>
              <input 
                type="text" 
                value={editClientName} 
                onChange={(e) => setEditClientName(e.target.value)} 
                className={fieldCls} 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#0a192f] block mb-1">Pessoa de Contato</label>
              <input 
                type="text" 
                value={editClientContact} 
                onChange={(e) => setEditClientContact(e.target.value)} 
                className={fieldCls} 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#0a192f] block mb-1">E-mail de Contato</label>
              <input 
                type="email" 
                value={editClientEmail} 
                onChange={(e) => setEditClientEmail(e.target.value)} 
                className={fieldCls} 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#0a192f] block mb-1">Telefone de Contato</label>
              <input 
                type="text" 
                value={editClientPhone} 
                onChange={(e) => setEditClientPhone(e.target.value)} 
                className={fieldCls} 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#0a192f] block mb-1">CNPJ do Cliente</label>
              <input 
                type="text" 
                value={editClientCnpj} 
                onChange={(e) => setEditClientCnpj(e.target.value)} 
                className={fieldCls} 
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-bold text-[#0a192f] block mb-1">Endereço do Cliente</label>
              <input 
                type="text" 
                value={editClientAddress} 
                onChange={(e) => setEditClientAddress(e.target.value)} 
                className={fieldCls} 
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm font-medium text-slate-700">
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">Empresa</span>
              <span>{details.clientName || document.client || "Não informado"}</span>
            </div>
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">Contato</span>
              <span>{details.clientContact || "Não informado"}</span>
            </div>
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">E-mail</span>
              <span>{details.clientEmail || "Não informado"}</span>
            </div>
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">Telefone</span>
              <span>{details.clientPhone || "Não informado"}</span>
            </div>
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">CNPJ</span>
              <span>{details.clientCnpj || "Não informado"}</span>
            </div>
            <div className="md:col-span-2">
              <span className="text-[10px] font-black text-slate-400 uppercase block mb-0.5">Endereço</span>
              <span>{details.clientAddress || "Não informado"}</span>
            </div>
          </div>
        )}
      </div>

      {document.service === "Energia Solar / Usina Fotovoltaica" ? (
        <div className="space-y-6">
          {/* Dimensionamento */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">Dimensionamento do Sistema</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-slate-700">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Geração Estimada</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.solarSystem?.monthlyGeneration} {details.solarSystem?.generationUnit || "kWh/mês"}</span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Potência Usina</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.solarSystem?.installedPowerKwp} kWp</span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Área Estimada</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.solarSystem?.requiredArea} m²</span>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Qtd de Painéis</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.solarSystem?.moduleQuantity} módulos</span>
              </div>
            </div>
          </div>

          {/* Equipamentos */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest">Equipamentos da Proposta</h2>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-3 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Descrição</th>
                  <th className="px-4 py-3 text-center text-xs font-black text-slate-400 uppercase tracking-wider w-24">Qtd</th>
                  <th className="px-4 py-3 text-center text-xs font-black text-slate-400 uppercase tracking-wider w-24">Marca</th>
                  <th className="px-4 py-3 text-center text-xs font-black text-slate-400 uppercase tracking-wider w-36">Modelo</th>
                  <th className="px-6 py-3 text-right text-xs font-black text-slate-400 uppercase tracking-wider w-32">Garantia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {details.equipment?.map((eq: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/40">
                    <td className="px-6 py-3 font-bold text-[#0a192f]">{eq.name || eq.description}</td>
                    <td className="px-4 py-3 text-center">{eq.quantity}</td>
                    <td className="px-4 py-3 text-center">{eq.brand || "-"}</td>
                    <td className="px-4 py-3 text-center">{eq.model || "-"}</td>
                    <td className="px-6 py-3 text-right">{eq.warranty || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Condições Comerciais */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">Condições Comerciais</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Valor do Investimento</span>
                <span className="text-sm font-black text-slate-800">{details.commercial?.finalValue?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || document.value}</span>
              </div>
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Forma de Pagamento</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.commercial?.paymentMethod}</span>
              </div>
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Prazo de Instalação</span>
                <span className="text-sm font-bold text-[#0a192f]">{details.deadlines?.installationDeadline} contados após {details.deadlines?.deadlineStartCondition}</span>
              </div>
              <div className="md:col-span-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 uppercase block mb-1">Valor por Extenso</span>
                <span className="text-xs font-bold text-slate-600 italic">"{details.commercial?.valueInWords}"</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Objective */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Objetivo</h2>
            {isEditingDoc ? (
              <textarea 
                rows={4} 
                value={editObjective} 
                onChange={(e) => setEditObjective(e.target.value)} 
                className={`${fieldCls} resize-none`}
              />
            ) : (
              <p className="text-slate-700 font-medium leading-relaxed whitespace-pre-line">{details.objective || "Não informado"}</p>
            )}
          </div>

          {/* Scope + Activities */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-5">
            <div>
              <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Escopo Técnico</h2>
              {isEditingDoc ? (
                <textarea 
                  rows={5} 
                  value={editScope} 
                  onChange={(e) => setEditScope(e.target.value)} 
                  className={`${fieldCls} resize-none`}
                />
              ) : (
                <p className="text-slate-700 font-medium leading-relaxed whitespace-pre-line">{details.scope || "Não detalhado"}</p>
              )}
            </div>
            {!isEditingDoc && activities.length > 0 && (
              <div className="border-t border-slate-100 pt-5">
                <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-3">Atividades Inclusas</h2>
                <ul className="space-y-2">
                  {activities.map((act: string, i: number) => (
                    <li key={i} className="flex items-start gap-3 text-slate-700 font-medium text-sm">
                      <CheckCircle size={16} className="text-[#b07d3b] mt-0.5 shrink-0" />
                      {act}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Investment table */}
          {(items.length > 0 || isEditingDoc) && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest">Investimento</h2>
                {isEditingDoc && (
                  <button 
                    type="button" 
                    onClick={addEditItem}
                    className="text-xs font-bold text-[#b07d3b] hover:text-[#0a192f] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus size={14} /> Adicionar Item
                  </button>
                )}
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-6 py-3 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Descrição</th>
                    <th className="px-4 py-3 text-center text-xs font-black text-slate-400 uppercase tracking-wider w-24">Qtd</th>
                    <th className="px-4 py-3 text-center text-xs font-black text-slate-400 uppercase tracking-wider w-24">Un.</th>
                    <th className="px-4 py-3 text-right text-xs font-black text-slate-400 uppercase tracking-wider w-36">Valor Unit.</th>
                    <th className="px-6 py-3 text-right text-xs font-black text-slate-400 uppercase tracking-wider w-32">Total</th>
                    {isEditingDoc && <th className="w-12"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {items.map((item: any, i: number) => (
                    <tr key={i} className="hover:bg-[#fdfbf7] transition-colors">
                      <td className="px-6 py-3 font-medium text-slate-700">
                        {isEditingDoc ? (
                          <input 
                            type="text" 
                            value={item.description} 
                            onChange={(e) => updateEditItem(i, "description", e.target.value)} 
                            className={fieldCls}
                          />
                        ) : (
                          item.description
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600">
                        {isEditingDoc ? (
                          <input 
                            type="number" 
                            min={1} 
                            value={item.quantity} 
                            onChange={(e) => updateEditItem(i, "quantity", Number(e.target.value))} 
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white text-center"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-500 text-xs font-bold">
                        {isEditingDoc ? (
                          <select 
                            value={item.unit} 
                            onChange={(e) => updateEditItem(i, "unit", e.target.value)} 
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white"
                          >
                            <option>Serv.</option><option>Un.</option><option>Lote</option><option>m²</option><option>m³</option><option>hr</option>
                          </select>
                        ) : (
                          item.unit
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {isEditingDoc ? (
                          <input 
                            type="number" 
                            min={0} 
                            step={0.01} 
                            value={item.unitValue} 
                            onChange={(e) => updateEditItem(i, "unitValue", Number(e.target.value))} 
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white text-right"
                          />
                        ) : (
                          formatCurrency(item.unitValue || 0)
                        )}
                      </td>
                      <td className="px-6 py-3 text-right font-black text-[#0a192f]">
                        {formatCurrency(item.total || 0)}
                      </td>
                      {isEditingDoc && (
                        <td className="px-3 py-3 text-center">
                          {items.length > 1 && (
                            <button 
                              type="button" 
                              onClick={() => removeEditItem(i)} 
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0a192f]">
                    <td colSpan={4} className="px-6 py-4 text-[#d4a373] font-black text-sm uppercase tracking-wider">Valor Total do Investimento</td>
                    <td className="px-6 py-4 text-right text-[#d4a373] font-black text-lg">{formatCurrency(totalValue)}</td>
                    {isEditingDoc && <td></td>}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Commercial conditions */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">Condições Comerciais</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Prazo de Execução */}
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Prazo de Execução</p>
                {isEditingDoc ? (
                  <input 
                    type="text" 
                    value={editDeadline} 
                    onChange={(e) => setEditDeadline(e.target.value)} 
                    className={fieldCls}
                  />
                ) : (
                  <p className="text-sm font-bold text-[#0a192f] leading-snug">{details.deadline || "Não informado"}</p>
                )}
              </div>

              {/* Validade da Proposta */}
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Validade da Proposta</p>
                {isEditingDoc ? (
                  <input 
                    type="text" 
                    value={editValidity} 
                    onChange={(e) => setEditValidity(e.target.value)} 
                    className={fieldCls}
                  />
                ) : (
                  <p className="text-sm font-bold text-[#0a192f] leading-snug">{details.validity || "30 dias"}</p>
                )}
              </div>

              {/* Forma de Pagamento */}
              <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Forma de Pagamento</p>
                {isEditingDoc ? (
                  <textarea 
                    rows={2} 
                    value={editPaymentTerms} 
                    onChange={(e) => setEditPaymentTerms(e.target.value)} 
                    className={`${fieldCls} resize-none`}
                  />
                ) : (
                  <p className="text-sm font-bold text-[#0a192f] leading-snug">{details.paymentTerms || "Não informado"}</p>
                )}
              </div>

              {/* Observações (Full Width row) */}
              <div className="md:col-span-3 bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Observações</p>
                {isEditingDoc ? (
                  <textarea 
                    rows={3} 
                    value={editObservations} 
                    onChange={(e) => setEditObservations(e.target.value)} 
                    className={`${fieldCls} resize-none`}
                  />
                ) : (
                  <p className="text-sm font-bold text-[#0a192f] leading-snug whitespace-pre-line">{details.observations || "Nenhuma observação técnica registrada."}</p>
                )}
              </div>

            </div>
          </div>
        </>
      )}

      {/* ===== MODAL DE ENVIO VIA WHATSAPP ===== */}
      {showWhatsAppModal && document && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] border border-slate-100 shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 text-left">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-[10px] font-black text-green-600 uppercase tracking-widest block mb-0.5">WhatsApp Integrado</span>
                <h2 className="text-[#0a192f] font-black text-lg">Enviar Proposta</h2>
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
                  <p className="text-[11px] text-red-600/90 font-medium">Conecte a instância do WhatsApp do sistema antes de prosseguir com o envio.</p>
                </div>
              )}
            </div>

            {whatsappStatus === "CONNECTED" ? (
              <form onSubmit={handleConfirmSendWhatsApp} className="space-y-4">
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
