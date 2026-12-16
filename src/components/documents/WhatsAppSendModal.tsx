"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MessageCircle, X, Send, Loader2, CheckCircle2, AlertCircle, Wifi, WifiOff } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface WhatsAppSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentData: {
    id: string;
    title: string;
    client?: string;
    public_token?: string;
    details?: {
      clientPhone?: string;
    };
  } | null;
  onSent?: () => void;
}

export function WhatsAppSendModal({
  isOpen,
  onClose,
  documentData,
  onSent,
}: WhatsAppSendModalProps) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sendPdf, setSendPdf] = useState(true);
  const [whatsappStatus, setWhatsappStatus] = useState<string>("CHECKING");
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !documentData) return;

    const initialPhone = documentData.details?.clientPhone || "";
    setPhone(initialPhone);

    const previewUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/preview/${documentData.public_token || documentData.id}`
        : `/preview/${documentData.public_token || documentData.id}`;

    setMessage(
      `Olá, ${documentData.client || "Cliente"}!\n\nSegue o link para visualizar e aprovar a nossa Proposta Comercial de *${documentData.title}*:\n🔗 ${previewUrl}\n\nFicamos à disposição para esclarecer qualquer dúvida.`
    );
    setSendPdf(true);
    setFeedback(null);

    let cancelled = false;
    apiFetch<{ status?: string }>("/api/status")
      .then((res) => {
        if (!cancelled) setWhatsappStatus(res?.status || "OFFLINE");
      })
      .catch(() => {
        if (!cancelled) setWhatsappStatus("OFFLINE");
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, documentData]);

  if (!isOpen || !documentData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) {
      setFeedback({ type: "err", text: "Informe o número de WhatsApp do cliente com DDD." });
      return;
    }

    setIsSending(true);
    setFeedback(null);
    try {
      await apiFetch(`/v1/documents/${documentData.id}/send-whatsapp`, {
        method: "POST",
        bodyData: {
          to: phone.trim(),
          text: message.trim(),
          sendPdf,
        },
      });
      setFeedback({ type: "ok", text: "Proposta enviada com sucesso pelo WhatsApp!" });
      onSent?.();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Erro ao enviar proposta via WhatsApp.";
      setFeedback({ type: "err", text: msg });
    } finally {
      setIsSending(false);
    }
  };

  const isConnected = whatsappStatus === "CONNECTED";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a192f]/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <MessageCircle size={20} />
            </div>
            <div>
              <h2 className="font-extrabold text-[#0a192f] text-base">
                Enviar Proposta por WhatsApp
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-[280px]">
                {documentData.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Status Bar */}
        <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-500">Status do WhatsApp:</span>
          {isConnected ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
              <Wifi size={13} /> Conectado
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-700">
                <WifiOff size={13} /> {whatsappStatus}
              </span>
              <Link
                href="/whatsapp"
                className="underline font-bold text-[#0a192f] hover:text-[#d4a373]"
              >
                Conectar agora
              </Link>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              WhatsApp do Cliente (com DDD)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ex: 11999998888"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Mensagem (já inclui o link público da proposta)
            </label>
            <textarea
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-bold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendPdf}
              onChange={(e) => setSendPdf(e.target.checked)}
              className="w-4 h-4 rounded accent-[#0a192f]"
            />
            Enviar também o PDF da proposta em anexo (quando disponível)
          </label>

          {feedback && (
            <div
              className={`flex items-center gap-2 p-3 rounded-xl text-xs font-bold ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {feedback.type === "ok" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-600/20"
            >
              {isSending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              {isSending ? "Enviando..." : "Enviar pelo WhatsApp"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
