"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Download, CheckCircle, AlertCircle, FileText, User, Calendar, Clock, DollarSign, PenTool } from "lucide-react";

export default function PublicPreviewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const token = params?.id as string; // in preview/[id] route, 'id' holds the public token
  const contactId = searchParams?.get("contactId") || "";

  const [documentData, setDocumentData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Sign form states
  const [signerName, setSignerName] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [signerDoc, setSignerDoc] = useState("");
  const [isSigning, setIsSigning] = useState(false);
  const [showSignModal, setShowSignModal] = useState(false);
  const [modalError, setModalError] = useState("");
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawingState, setIsDrawingState] = useState(false);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    let clientX, clientY;
    if ("touches" in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      // Prevent scrolling when drawing on touch screens
      if (e.cancelable) e.preventDefault();
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawingState(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingState) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let clientX, clientY;
    if ("touches" in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      if (e.cancelable) e.preventDefault();
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawingState(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  async function loadDocument() {
    setIsLoading(true);
    setError("");
    try {
      const url = `/v1/documents/public/${token}/render?contactId=${contactId}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Proposta não encontrada ou link expirado.");
      }
      const data = await response.json();
      
      // Parse content if it is JSON
      let docObj = data;
      try {
        const parsed = JSON.parse(data.content);
        docObj = {
          ...data,
          ...parsed,
          status: data.status,
          id: String(data.id)
        };
      } catch (e) {
        // Use flat fallback
        docObj = {
          ...data,
          details: {
            objective: data.content,
            scope: "",
            items: [],
            validity: "30 dias"
          }
        };
      }
      
      setDocumentData(docObj);
    } catch (err: any) {
      setError(err.message || "Erro ao carregar proposta.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadDocument();
    }
  }, [token, contactId]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError("");
    if (!signerName.trim() || !signerEmail.trim() || !signerDoc.trim()) {
      setModalError("Todos os campos de assinatura são obrigatórios.");
      return;
    }

    const canvas = canvasRef.current;
    let signatureBase64 = "";
    if (canvas) {
      const blank = document.createElement("canvas");
      blank.width = canvas.width;
      blank.height = canvas.height;
      if (canvas.toDataURL() === blank.toDataURL()) {
        setModalError("Por favor, desenhe sua assinatura no campo indicado.");
        return;
      }
      signatureBase64 = canvas.toDataURL("image/png");
    }
    
    setIsSigning(true);
    try {
      const response = await fetch(`/v1/documents/public/${token}/sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: signerName,
          email: signerEmail,
          document: signerDoc,
          signature: signatureBase64
        })
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Erro ao assinar proposta.");
      }

      setShowSignModal(false);
      // Reload document to reflect signed state
      await loadDocument();
    } catch (err: any) {
      setModalError(err.message);
    } finally {
      setIsSigning(false);
    }
  };

  const openSignModal = () => {
    setModalError("");
    setSignerName("");
    setSignerEmail("");
    setSignerDoc("");
    setShowSignModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#fdfbf7] gap-4">
        <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm">Carregando proposta comercial...</p>
      </div>
    );
  }

  if (error || !documentData) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#fdfbf7] gap-4 p-6 text-center">
        <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-2">
          <AlertCircle size={32} />
        </div>
        <p className="text-xl font-bold text-[#0a192f]">{error || "Proposta não disponível."}</p>
        <p className="text-sm text-slate-500 max-w-sm">Verifique o link enviado ou entre em contato com a equipe de vendas.</p>
      </div>
    );
  }

  const details = documentData.details || {};
  const items = details.items || [];
  const totalValue = items.reduce((s: number, i: any) => s + (i.total || 0), 0);
  const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const isSigned = documentData.status === "Aceito";

  return (
    <div className="min-h-screen bg-[#fdfbf7] pb-16">
      {/* Top Header */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-12 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <svg xmlns="http://www.w3.org/2000/svg" width="110" height="30" viewBox="0 0 160 50">
            <text x="10" y="32" fill="#0a192f" fontFamily="Arial" fontSize="22" fontWeight="bold">VEELUEN</text>
            <circle cx="130" cy="25" r="8" fill="#b07d3b"/>
          </svg>
          <span className="text-slate-300 font-light">|</span>
          <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Proposta Comercial</span>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={`/v1/documents/public/${token}/pdf?contactId=${contactId}`}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-600 hover:text-[#0a192f] border border-slate-200 rounded-xl hover:bg-slate-50 transition-all cursor-pointer"
          >
            <Download size={14} />
            Baixar PDF
          </a>
          {!isSigned && (
            <button
              onClick={openSignModal}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all shadow-md cursor-pointer"
            >
              <PenTool size={14} />
              Assinar & Aceitar
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 md:px-12 mt-8 space-y-6">
        
        {/* Status banner */}
        {isSigned ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-3 shadow-sm">
            <CheckCircle size={20} className="shrink-0 text-emerald-600 animate-pulse" />
            <div className="text-xs">
              <span className="font-bold">Proposta Aceita!</span> Assinado eletronicamente por <strong className="font-extrabold">{documentData.signer_name}</strong> em {documentData.signed_at ? new Date(documentData.signed_at).toLocaleString("pt-BR") : ""}.
            </div>
          </div>
        ) : (
          <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl flex items-center gap-3 shadow-sm">
            <AlertCircle size={20} className="shrink-0 text-amber-600" />
            <div className="text-xs">
              <span className="font-bold">Aguardando seu Aceite.</span> Analise as condições abaixo e clique em <strong>Assinar & Aceitar</strong> no cabeçalho ou rodapé para fechar o negócio.
            </div>
          </div>
        )}

        {/* Title */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h1 className="text-2xl font-black text-[#0a192f] tracking-tight">{documentData.title}</h1>
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mt-2">Nº {documentData.id} • {documentData.service || "Serviço"}</p>
        </div>

        {/* Meta Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: User, label: "Cliente", value: details.clientName || documentData.client || "Não informado" },
            { icon: Calendar, label: "Emissão", value: documentData.date || new Date().toLocaleDateString("pt-BR") },
            { icon: Clock, label: "Validade", value: details.validity || "30 dias" },
            { icon: DollarSign, label: "Valor Total", value: documentData.value || formatCurrency(totalValue) },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between min-h-[85px]">
              <div className="flex items-center gap-2 mb-2">
                <Icon size={14} className="text-[#b07d3b]" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{label}</span>
              </div>
              <div className="font-bold text-[#0a192f] text-sm leading-snug">{value}</div>
            </div>
          ))}
        </div>

        {/* Objective */}
        {details.objective && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-3">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Objetivo da Proposta</h2>
            <div className="text-slate-700 font-medium leading-relaxed whitespace-pre-line text-sm">{details.objective}</div>
          </div>
        )}

        {/* Scope */}
        {details.scope && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Escopo Técnico</h2>
            <div className="text-slate-700 font-medium leading-relaxed whitespace-pre-line text-sm">{details.scope}</div>
            
            {details.activities && details.activities.length > 0 && (
              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Atividades Inclusas</h3>
                <ul className="space-y-2">
                  {details.activities.map((act: string, i: number) => act ? (
                    <li key={i} className="flex items-start gap-2.5 text-slate-700 font-medium text-xs">
                      <CheckCircle size={14} className="text-[#b07d3b] mt-0.5 shrink-0" />
                      {act}
                    </li>
                  ) : null)}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Investment Table */}
        {items.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Investimento</h2>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-3 text-left font-black text-slate-400 uppercase tracking-wider">Descrição</th>
                  <th className="px-4 py-3 text-center font-black text-slate-400 uppercase tracking-wider w-24">Qtd</th>
                  <th className="px-4 py-3 text-center font-black text-slate-400 uppercase tracking-wider w-24">Un.</th>
                  <th className="px-6 py-3 text-right font-black text-slate-400 uppercase tracking-wider w-32">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((item: any, i: number) => (
                  <tr key={i} className="hover:bg-[#fdfbf7] transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-700">{item.description}</td>
                    <td className="px-4 py-3.5 text-center text-slate-600">{item.quantity}</td>
                    <td className="px-4 py-3.5 text-center text-slate-500 font-bold">{item.unit}</td>
                    <td className="px-6 py-3.5 text-right font-black text-[#0a192f]">{formatCurrency(item.total || 0)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0a192f]">
                  <td colSpan={3} className="px-6 py-4 text-[#d4a373] font-black uppercase tracking-wider">Valor Total do Investimento</td>
                  <td className="px-6 py-4 text-right text-[#d4a373] font-black text-sm">{documentData.value || formatCurrency(totalValue)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Commercial conditions */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Condições Comerciais</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Prazo de Execução</p>
              <p className="text-xs font-bold text-[#0a192f]">{details.deadline || "Não informado"}</p>
            </div>
            <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Validade da Proposta</p>
              <p className="text-xs font-bold text-[#0a192f]">{details.validity || "30 dias"}</p>
            </div>
            <div className="bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Forma de Pagamento</p>
              <p className="text-xs font-bold text-[#0a192f] whitespace-pre-line">{details.paymentTerms || "Não informado"}</p>
            </div>
            {details.observations && (
              <div className="md:col-span-3 bg-[#fdfbf7] p-4 rounded-xl border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Observações Técnicas</p>
                <p className="text-xs font-bold text-[#0a192f] whitespace-pre-line">{details.observations}</p>
              </div>
            )}
          </div>
        </div>

        {/* Audit / Signature details */}
        {isSigned && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Assinatura Digital Auditada</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium text-slate-700">
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase block mb-0.5">Assinado por</span>
                <span className="font-bold">{documentData.signer_name}</span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase block mb-0.5">E-mail</span>
                <span>{documentData.signer_email}</span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase block mb-0.5">Documento (CPF/CNPJ)</span>
                <span>{documentData.signer_document}</span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase block mb-0.5">Data/Hora (UTC-3)</span>
                <span>{documentData.signed_at ? new Date(documentData.signed_at).toLocaleString("pt-BR") : ""}</span>
              </div>
              <div className="md:col-span-2">
                <span className="text-[9px] font-black text-slate-400 uppercase block mb-0.5">Endereço IP</span>
                <span className="font-mono text-slate-500">{documentData.signer_ip || "Registrado"}</span>
              </div>
              {documentData.signer_signature && (
                <div className="md:col-span-2 mt-2">
                  <span className="text-[9px] font-black text-slate-400 uppercase block mb-1">Assinatura Manual</span>
                  <div className="bg-slate-50 border border-slate-200/50 rounded-xl p-3 inline-block">
                    <img 
                      src={documentData.signer_signature} 
                      alt="Assinatura Manual" 
                      className="max-h-16 object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer closing actions */}
        {!isSigned && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-[#0a192f] text-sm">Pronto para fechar o negócio?</h3>
              <p className="text-xs text-slate-400 font-medium">Aceite a proposta comercial online de forma rápida e segura.</p>
            </div>
            <button
              onClick={openSignModal}
              className="w-full md:w-auto px-6 py-3 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <PenTool size={16} />
              Assinar & Aceitar Proposta
            </button>
          </div>
        )}

      </main>

      {/* Signature Modal */}
      {showSignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-100 shadow-2xl p-6 relative animate-in zoom-in-95 duration-200">
            <h2 className="text-[#0a192f] font-black text-lg mb-1">Assinatura Eletrônica</h2>
            <p className="text-slate-400 font-medium text-xs mb-4">Ao preencher os dados abaixo, você declara o aceite desta proposta e de todos os termos técnicos.</p>
            
            <form onSubmit={handleSign} className="space-y-4">
              {modalError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold mb-2">
                  {modalError}
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-[#0a192f] block mb-1">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white text-slate-700"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#0a192f] block mb-1">E-mail Corporativo</label>
                <input
                  type="email"
                  required
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                  placeholder="exemplo@empresa.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white text-slate-700"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#0a192f] block mb-1">CPF ou CNPJ</label>
                <input
                  type="text"
                  required
                  value={signerDoc}
                  onChange={(e) => setSignerDoc(e.target.value)}
                  placeholder="000.000.000-00 ou 00.000.000/0001-00"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white text-slate-700"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-[#0a192f] block">Assinatura na Tela</label>
                  <button 
                    type="button" 
                    onClick={clearCanvas} 
                    className="text-[10px] font-black text-amber-700 hover:text-amber-800 uppercase tracking-wider cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
                <div className="border border-slate-200 rounded-xl bg-slate-50 overflow-hidden relative" style={{ height: "140px" }}>
                  <canvas
                    ref={canvasRef}
                    width={400}
                    height={140}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    className="w-full h-full block cursor-crosshair touch-none"
                  />
                  <div className="absolute bottom-2 right-2 text-[8px] font-black text-slate-400 uppercase pointer-events-none select-none">
                    Desenhe sua assinatura aqui
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSigning}
                  className="flex-1 py-2.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all shadow-md text-xs cursor-pointer flex items-center justify-center"
                >
                  {isSigning ? "Processando..." : "Confirmar Aceite"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSignModal(false)}
                  className="px-4 py-2.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold rounded-xl transition-all text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
