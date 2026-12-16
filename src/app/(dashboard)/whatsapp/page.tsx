"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  MessageSquare,
  QrCode,
  RefreshCw,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Smartphone,
  Wifi,
  WifiOff,
  Send,
  Users,
  Bot,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Search,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useNotifications } from "@/components/notifications/NotificationContext";

type WhatsAppStatus =
  | "IDLE"
  | "STARTING"
  | "QR_READY"
  | "CONNECTED"
  | "DISCONNECTED"
  | "ERROR"
  | string;

interface Contact {
  contact_id: string;
  name: string;
  last_message?: string;
  last_update?: string;
  is_paused?: number;
  status?: string;
}

interface ChatMessage {
  id?: number;
  sender: string;
  text: string;
  timestamp?: string;
}

const QUICK_TEMPLATES = [
  {
    label: "Proposta Pronta",
    text: "Olá! Tudo bem? Sua proposta comercial da Veeluen já está pronta. Posso te enviar os detalhes agora?",
  },
  {
    label: "Follow-up Orçamento",
    text: "Olá! Passando para saber se conseguiu analisar o orçamento que enviamos e se ficou alguma dúvida técnica ou comercial.",
  },
  {
    label: "Agendar Visita",
    text: "Olá! Podemos agendar uma visita técnica ou reunião rápida para finalizar o dimensionamento do seu projeto?",
  },
];

export default function WhatsAppPage() {
  const { socket } = useNotifications();
  const [status, setStatus] = useState<WhatsAppStatus>("IDLE");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  // Envio rápido
  const [quickPhone, setQuickPhone] = useState("");
  const [quickText, setQuickText] = useState("");
  const [isSendingQuick, setIsSendingQuick] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  // Mini-Inbox
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState("");
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const fetchQr = useCallback(async () => {
    try {
      const data = await apiFetch<{ qr?: string; message?: string; status?: string }>("/api/qr");
      if (data?.qr) {
        setQrCode(data.qr);
        setStatus("QR_READY");
        setErrorMessage(null);
      }
    } catch {
      // QR ainda não disponível
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    setIsLoadingContacts(true);
    try {
      const data = await apiFetch<Contact[]>("/api/inbox/contacts");
      if (Array.isArray(data)) {
        setContacts(data);
      }
    } catch {
      // Silencioso
    } finally {
      setIsLoadingContacts(false);
    }
  }, []);

  const fetchMessages = useCallback(async (contactId: string) => {
    setIsLoadingMessages(true);
    try {
      const data = await apiFetch<ChatMessage[]>(
        `/api/inbox/messages/${encodeURIComponent(contactId)}`
      );
      if (Array.isArray(data)) {
        setMessages(data);
      }
    } catch {
      setMessages([]);
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    setErrorMessage(null);
    try {
      const data = await apiFetch<{ status: WhatsAppStatus }>("/api/status");
      const currentStatus = data?.status || "DISCONNECTED";
      setStatus(currentStatus);

      if (currentStatus === "QR_READY") {
        await fetchQr();
      } else if (currentStatus === "CONNECTED") {
        setQrCode(null);
        await fetchContacts();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Não foi possível verificar o status do WhatsApp.";
      setErrorMessage(message);
      setStatus("ERROR");
    } finally {
      setIsLoading(false);
    }
  }, [fetchQr, fetchContacts]);

  // Carrega status inicial
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Escuta eventos em tempo real via Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleStatusUpdate = (payload: {
      status?: WhatsAppStatus;
      qr?: string | null;
      error?: string;
    }) => {
      if (payload.status) {
        setStatus(payload.status);
      }
      if (payload.qr !== undefined) {
        setQrCode(payload.qr);
      }
      if (payload.status === "CONNECTED") {
        setQrCode(null);
        setErrorMessage(null);
        fetchContacts();
      }
      if (payload.error) {
        setErrorMessage(payload.error);
      }
      setIsLoading(false);
    };

    const handleNewMessage = (payload: {
      contactId: string;
      sender: string;
      text: string;
      name?: string;
    }) => {
      // Atualiza lista de contatos
      fetchContacts();
      // Se for o contato aberto, adiciona mensagem ao vivo
      if (selectedContact && selectedContact.contact_id === payload.contactId) {
        setMessages((prev) => [
          ...prev,
          { sender: payload.sender, text: payload.text, timestamp: new Date().toISOString() },
        ]);
      }
    };

    socket.on("whatsapp_status", handleStatusUpdate);
    socket.on("new_message", handleNewMessage);
    return () => {
      socket.off("whatsapp_status", handleStatusUpdate);
      socket.off("new_message", handleNewMessage);
    };
  }, [socket, selectedContact, fetchContacts]);

  // Scroll automático para última mensagem
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Polling de segurança enquanto estiver STARTING ou aguardando QR
  useEffect(() => {
    if (status !== "STARTING" && status !== "QR_READY") return;

    const interval = setInterval(() => {
      if (status === "STARTING") {
        fetchStatus();
      } else if (status === "QR_READY" && !qrCode) {
        fetchQr();
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [status, qrCode, fetchStatus, fetchQr]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setErrorMessage(null);
    try {
      await apiFetch("/api/logout", { method: "POST" });
      setStatus("DISCONNECTED");
      setQrCode(null);
      setSelectedContact(null);
      setMessages([]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erro ao desconectar o WhatsApp.";
      setErrorMessage(message);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleReconnect = async () => {
    setIsLoading(true);
    setQrCode(null);
    setErrorMessage(null);
    await fetchStatus();
  };

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPhone.trim() || !quickText.trim()) return;

    setIsSendingQuick(true);
    setQuickFeedback(null);
    try {
      await apiFetch("/api/send", {
        method: "POST",
        body: JSON.stringify({ to: quickPhone.trim(), text: quickText.trim() }),
      });
      setQuickFeedback({ type: "ok", msg: "Mensagem enviada com sucesso pelo WhatsApp!" });
      setQuickText("");
      fetchContacts();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao enviar mensagem.";
      setQuickFeedback({ type: "err", msg });
    } finally {
      setIsSendingQuick(false);
    }
  };

  const handleSelectContact = (contact: Contact) => {
    setSelectedContact(contact);
    fetchMessages(contact.contact_id);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact || !replyText.trim()) return;

    const textToSend = replyText.trim();
    setIsSendingReply(true);
    try {
      await apiFetch("/api/send", {
        method: "POST",
        body: JSON.stringify({ to: selectedContact.contact_id, text: textToSend }),
      });
      setReplyText("");
      setMessages((prev) => [
        ...prev,
        { sender: "agent", text: textToSend, timestamp: new Date().toISOString() },
      ]);
      fetchContacts();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Falha ao enviar resposta.");
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleTogglePauseAI = async (contact: Contact) => {
    const nextPaused = contact.is_paused ? false : true;
    try {
      await apiFetch("/api/inbox/toggle-pause", {
        method: "POST",
        body: JSON.stringify({ contactId: contact.contact_id, isPaused: nextPaused }),
      });
      setContacts((prev) =>
        prev.map((c) =>
          c.contact_id === contact.contact_id ? { ...c, is_paused: nextPaused ? 1 : 0 } : c
        )
      );
      if (selectedContact?.contact_id === contact.contact_id) {
        setSelectedContact({ ...contact, is_paused: nextPaused ? 1 : 0 });
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Erro ao alterar status da IA.");
    }
  };

  const filteredContacts = contacts.filter((c) => {
    const q = contactSearch.toLowerCase();
    return (
      (c.name || "").toLowerCase().includes(q) || (c.contact_id || "").toLowerCase().includes(q)
    );
  });

  const activeAICount = contacts.filter((c) => !c.is_paused).length;

  const renderStatusBadge = () => {
    switch (status) {
      case "CONNECTED":
        return (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Wifi size={14} />
            Conectado
          </span>
        );
      case "QR_READY":
        return (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <QrCode size={14} />
            Aguardando leitura do QR Code
          </span>
        );
      case "STARTING":
        return (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <Loader2 size={14} className="animate-spin" />
            Inicializando sessão...
          </span>
        );
      case "ERROR":
        return (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
            <AlertCircle size={14} />
            Erro na conexão
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <WifiOff size={14} />
            Desconectado
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
              <MessageSquare size={24} />
            </span>
            Central WhatsApp
          </h1>
          <p className="text-slate-500 mt-1">
            Gerencie sua conexão, envie mensagens rápidas com templates e acompanhe conversas ao
            vivo.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {renderStatusBadge()}
          <button
            onClick={handleReconnect}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-[#0a192f] hover:bg-slate-50 transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
            Atualizar
          </button>
          {status === "CONNECTED" && (
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isLoggingOut ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <LogOut size={16} />
              )}
              Desconectar
            </button>
          )}
        </div>
      </div>

      {/* Erro global */}
      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Atenção</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* MODO CONECTADO: Central de Controle Completa */}
      {status === "CONNECTED" ? (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Sessão WhatsApp
                </p>
                <p className="text-xl font-extrabold text-[#0a192f]">Ativa e Online</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
              <div className="p-3 rounded-xl bg-[#0a192f]/5 text-[#0a192f]">
                <Users size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Conversas Registradas
                </p>
                <p className="text-xl font-extrabold text-[#0a192f]">{contacts.length}</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
              <div className="p-3 rounded-xl bg-[#d4a373]/15 text-[#0a192f]">
                <Bot size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  IA Ativa nos Contatos
                </p>
                <p className="text-xl font-extrabold text-[#0a192f]">{activeAICount}</p>
              </div>
            </div>
          </div>

          {/* Grid principal: Envio Rápido + Mini-Inbox */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Envio Rápido + Templates */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#0a192f] text-[#d4a373]">
                  <Send size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0a192f]">Envio Rápido</h2>
                  <p className="text-xs text-slate-500">
                    Dispare mensagens para clientes sem sair do painel.
                  </p>
                </div>
              </div>

              {/* Templates */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-[#d4a373]" />
                  Templates rápidos de orçamento:
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setQuickText(tpl.text)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-[#0a192f] hover:bg-[#d4a373]/20 transition-all cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleQuickSend} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Número do WhatsApp (com DDD)
                  </label>
                  <input
                    type="text"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    placeholder="Ex: 11999998888"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a192f]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Mensagem</label>
                  <textarea
                    rows={4}
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    placeholder="Digite sua mensagem ou selecione um template acima..."
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a192f]/20 resize-none"
                  />
                </div>

                {quickFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs font-bold ${
                      quickFeedback.type === "ok"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    {quickFeedback.msg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSendingQuick}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSendingQuick ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} />
                  )}
                  Enviar Mensagem
                </button>
              </form>
            </div>

            {/* Mini-Inbox ao vivo */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[460px]">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#0a192f] flex items-center gap-2">
                  <MessageSquare size={18} className="text-[#d4a373]" />
                  Conversas Recentes
                </h2>
                <div className="relative w-52">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder="Buscar contato..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a192f]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0">
                {/* Lista de contatos */}
                <div className="md:col-span-5 border-r border-slate-100 overflow-y-auto max-h-[400px] divide-y divide-slate-100">
                  {isLoadingContacts ? (
                    <div className="p-6 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                      <Loader2 size={14} className="animate-spin" /> Carregando...
                    </div>
                  ) : filteredContacts.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs">
                      Nenhuma conversa registrada ainda. Envie ou receba uma mensagem para aparecer
                      aqui.
                    </div>
                  ) : (
                    filteredContacts.map((c) => {
                      const isSelected = selectedContact?.contact_id === c.contact_id;
                      return (
                        <button
                          key={c.contact_id}
                          onClick={() => handleSelectContact(c)}
                          className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                            isSelected ? "bg-[#0a192f]/5" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[#0a192f] truncate">
                              {c.name || c.contact_id.split("@")[0]}
                            </p>
                            {c.is_paused ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                                IA Pausada
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                IA Ativa
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-1">
                            {c.last_message || c.contact_id.split("@")[0]}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Área do Chat */}
                <div className="md:col-span-7 flex flex-col max-h-[400px]">
                  {selectedContact ? (
                    <>
                      <div className="p-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/60">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0a192f] truncate">
                            {selectedContact.name || selectedContact.contact_id.split("@")[0]}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {selectedContact.contact_id.split("@")[0]}
                          </p>
                        </div>
                        <button
                          onClick={() => handleTogglePauseAI(selectedContact)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
                            selectedContact.is_paused
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                          }`}
                        >
                          {selectedContact.is_paused ? (
                            <>
                              <PlayCircle size={14} /> Ativar IA
                            </>
                          ) : (
                            <>
                              <PauseCircle size={14} /> Pausar IA
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#fdfbf7]">
                        {isLoadingMessages ? (
                          <div className="text-center text-xs text-slate-400 py-8">
                            Carregando mensagens...
                          </div>
                        ) : messages.length === 0 ? (
                          <div className="text-center text-xs text-slate-400 py-8">
                            Nenhuma mensagem nesta conversa ainda.
                          </div>
                        ) : (
                          messages.map((m, idx) => {
                            const isMe = m.sender === "agent" || m.sender === "bot";
                            return (
                              <div
                                key={m.id ?? idx}
                                className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                              >
                                <div
                                  className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                                    isMe
                                      ? "bg-[#0a192f] text-white rounded-br-sm"
                                      : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm"
                                  }`}
                                >
                                  {m.text}
                                </div>
                              </div>
                            );
                          })
                        )}
                        <div ref={messagesEndRef} />
                      </div>

                      <form
                        onSubmit={handleSendReply}
                        className="p-2.5 border-t border-slate-100 flex items-center gap-2 bg-white"
                      >
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Responder conversa..."
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a192f]/15"
                        />
                        <button
                          type="submit"
                          disabled={isSendingReply || !replyText.trim()}
                          className="p-2 rounded-xl bg-[#0a192f] text-[#d4a373] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                        >
                          {isSendingReply ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Send size={15} />
                          )}
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                      <MessageSquare size={28} className="mb-2 opacity-40" />
                      <p className="text-xs font-medium">
                        Selecione uma conversa ao lado para visualizar o histórico, responder ou
                        pausar a IA.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* MODO DESCONECTADO / QR CODE */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col items-center justify-center min-h-[380px] text-center">
            {isLoading || status === "STARTING" ? (
              <div className="space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#0a192f]/5 flex items-center justify-center mx-auto">
                  <Loader2 size={32} className="animate-spin text-[#0a192f]" />
                </div>
                <h2 className="text-xl font-bold text-[#0a192f]">
                  Iniciando instância do WhatsApp...
                </h2>
                <p className="text-slate-500 max-w-md text-sm">
                  Estamos preparando o navegador e gerando o QR Code de conexão. Isso pode levar
                  alguns segundos na primeira inicialização.
                </p>
              </div>
            ) : status === "QR_READY" && qrCode ? (
              <div className="space-y-5">
                <div className="p-4 bg-white rounded-2xl border-2 border-[#0a192f]/10 shadow-sm inline-block">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(
                      qrCode
                    )}`}
                    alt="QR Code do WhatsApp"
                    width={260}
                    height={260}
                    className="rounded-lg"
                  />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#0a192f]">
                    Escaneie o QR Code com seu celular
                  </h2>
                  <p className="text-slate-500 text-sm mt-1">
                    O código é atualizado automaticamente caso expire.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
                  <QrCode size={32} className="text-slate-500" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#0a192f]">WhatsApp desconectado</h2>
                  <p className="text-slate-500 text-sm mt-1 max-w-md">
                    Clique no botão abaixo para iniciar uma nova sessão e gerar o QR Code.
                  </p>
                </div>
                <button
                  onClick={handleReconnect}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 transition-all cursor-pointer"
                >
                  <QrCode size={18} />
                  Gerar QR Code
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#d4a373]/15 text-[#0a192f]">
                <Smartphone size={20} />
              </div>
              <h3 className="text-lg font-bold text-[#0a192f]">Como conectar</h3>
            </div>

            <ol className="space-y-4 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-[#0a192f] text-[#d4a373] font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Abra o <strong>WhatsApp</strong> no seu celular.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-[#0a192f] text-[#d4a373] font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Toque em <strong>Mais opções (⋮)</strong> no Android ou{" "}
                  <strong>Configurações</strong> no iPhone.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-[#0a192f] text-[#d4a373] font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Selecione <strong>Dispositivos conectados</strong> e toque em{" "}
                  <strong>Conectar dispositivo</strong>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-[#0a192f] text-[#d4a373] font-bold text-xs flex items-center justify-center shrink-0">
                  4
                </span>
                <span>Aponte a câmera do celular para o QR Code exibido ao lado.</span>
              </li>
            </ol>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-400">
              Assim que conectado, você terá acesso ao envio rápido com templates, conversas ao vivo
              e controle da IA por contato.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
