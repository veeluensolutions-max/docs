"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Megaphone,
  Send,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  StopCircle,
  Wifi,
  WifiOff,
  Sparkles,
  Clock,
  Search,
  CheckSquare,
  Square,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useNotifications } from "@/components/notifications/NotificationContext";

interface ContactItem {
  id?: number | string;
  contact_id?: string;
  name?: string;
  phone?: string;
  segment?: string;
}

interface BroadcastState {
  active: boolean;
  status?: "running" | "completed" | "cancelled" | string;
  total: number;
  currentIndex: number;
  stats: {
    sent: number;
    failed: number;
  };
}

const CAMPAIGN_TEMPLATES = [
  {
    label: "Reativação de Orçamento",
    text: "Olá! Tudo bem? Passando para lembrar que ainda temos condições especiais disponíveis para o seu projeto com a Veeluen. Gostaria de revisar a proposta?",
  },
  {
    label: "Condição Especial Solar",
    text: "Olá! Esta semana estamos com condições diferenciadas de parcelamento e homologação para projetos de Energia Solar Fotovoltaica. Posso te enviar uma simulação atualizada?",
  },
  {
    label: "Aviso Comercial",
    text: "Olá! A equipe da Veeluen Solutions está com agenda aberta para novas visitas técnicas e dimensionamentos nesta semana. Responda esta mensagem se quiser reservar um horário!",
  },
];

export default function BroadcastPage() {
  const { socket } = useNotifications();
  const [whatsappStatus, setWhatsappStatus] = useState<string>("CHECKING");
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [manualNumbers, setManualNumbers] = useState("");
  const [message, setMessage] = useState("");
  const [delay, setDelay] = useState<number>(15);

  const [isLoadingContacts, setIsLoadingContacts] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [campaign, setCampaign] = useState<BroadcastState>({
    active: false,
    total: 0,
    currentIndex: 0,
    stats: { sent: 0, failed: 0 },
  });

  const loadInitialData = useCallback(async () => {
    setIsLoadingContacts(true);
    try {
      const [waRes, contactsRes, bcRes] = await Promise.allSettled([
        apiFetch<{ status?: string }>("/api/status"),
        apiFetch<ContactItem[]>("/v1/contacts"),
        apiFetch<BroadcastState>("/api/broadcast/status"),
      ]);

      if (waRes.status === "fulfilled") {
        setWhatsappStatus(waRes.value?.status || "OFFLINE");
      } else {
        setWhatsappStatus("OFFLINE");
      }

      if (contactsRes.status === "fulfilled" && Array.isArray(contactsRes.value)) {
        setContacts(contactsRes.value);
      }

      if (bcRes.status === "fulfilled" && bcRes.value) {
        setCampaign({
          active: !!bcRes.value.active,
          status: bcRes.value.status,
          total: bcRes.value.total || 0,
          currentIndex: bcRes.value.currentIndex || 0,
          stats: bcRes.value.stats || { sent: 0, failed: 0 },
        });
      }
    } finally {
      setIsLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Escuta progresso ao vivo via Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleProgress = (payload: {
      status?: string;
      stats?: { sent: number; failed: number };
      currentIndex?: number;
      total?: number;
    }) => {
      setCampaign((prev) => ({
        active: payload.status === "running",
        status: payload.status || prev.status,
        total: payload.total ?? prev.total,
        currentIndex: payload.currentIndex ?? prev.currentIndex,
        stats: payload.stats ?? prev.stats,
      }));
    };

    socket.on("broadcast_progress", handleProgress);
    return () => {
      socket.off("broadcast_progress", handleProgress);
    };
  }, [socket]);

  const getContactPhone = (c: ContactItem): string => {
    const raw = c.phone || c.contact_id || "";
    return raw.replace(/@c\.us$/i, "").trim();
  };

  const togglePhone = (phone: string) => {
    if (!phone) return;
    setSelectedPhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  };

  const filteredContacts = contacts.filter((c) => {
    const q = contactSearch.toLowerCase();
    const phone = getContactPhone(c);
    return (
      phone.length > 0 &&
      ((c.name || "").toLowerCase().includes(q) || phone.toLowerCase().includes(q))
    );
  });

  const handleSelectAllFiltered = () => {
    const phones = filteredContacts.map(getContactPhone).filter(Boolean);
    setSelectedPhones((prev) => Array.from(new Set([...prev, ...phones])));
  };

  const handleClearSelection = () => {
    setSelectedPhones([]);
  };

  const getAllRecipients = (): string[] => {
    const manualList = manualNumbers
      .split(/[\n,;]+/)
      .map((n) => n.trim())
      .filter((n) => n.replace(/\D/g, "").length >= 8);
    return Array.from(new Set([...selectedPhones, ...manualList]));
  };

  const recipients = getAllRecipients();

  const handleStartCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (recipients.length === 0) {
      setFeedback({
        type: "err",
        text: "Selecione pelo menos um contato ou informe um número manualmente.",
      });
      return;
    }
    if (!message.trim()) {
      setFeedback({ type: "err", text: "Digite a mensagem da campanha." });
      return;
    }

    setIsStarting(true);
    try {
      const res = await apiFetch<{ success?: boolean; total?: number; message?: string }>(
        "/api/broadcast/send",
        {
          method: "POST",
          bodyData: {
            numbers: recipients,
            message: message.trim(),
            delay: Math.max(3, Number(delay) || 15),
          },
        }
      );

      setCampaign({
        active: true,
        status: "running",
        total: res?.total || recipients.length,
        currentIndex: 0,
        stats: { sent: 0, failed: 0 },
      });
      setFeedback({
        type: "ok",
        text: `Campanha iniciada para ${recipients.length} destinatário(s)!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao iniciar disparo em massa.";
      setFeedback({ type: "err", text: msg });
    } finally {
      setIsStarting(false);
    }
  };

  const handleCancelCampaign = async () => {
    setIsCancelling(true);
    setFeedback(null);
    try {
      await apiFetch("/api/broadcast/cancel", { method: "POST" });
      setCampaign((prev) => ({ ...prev, active: false, status: "cancelled" }));
      setFeedback({ type: "ok", text: "Disparo em massa cancelado com sucesso." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao cancelar disparo.";
      setFeedback({ type: "err", text: msg });
    } finally {
      setIsCancelling(false);
    }
  };

  const isConnected = whatsappStatus === "CONNECTED";
  const formatStatusLabel = (st: string) => {
    switch (st) {
      case "STARTING":
      case "INITIALIZING":
        return "Inicializando...";
      case "QR_READY":
        return "Aguardando QR Code";
      case "CHECKING":
        return "Verificando...";
      case "OFFLINE":
      case "DISCONNECTED":
        return "Desconectado";
      default:
        return st;
    }
  };
  const progressPercent =
    campaign.total > 0
      ? Math.min(100, Math.round(((campaign.stats.sent + campaign.stats.failed) / campaign.total) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
              <Megaphone size={24} />
            </span>
            Disparos em Massa
          </h1>
          <p className="text-slate-500 mt-1">
            Envie campanhas segmentadas pelo WhatsApp com intervalo seguro entre mensagens.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isConnected ? (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Wifi size={14} /> WhatsApp Conectado
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <WifiOff size={14} /> {formatStatusLabel(whatsappStatus)}
              </span>
              <Link
                href="/whatsapp"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95"
              >
                Conectar WhatsApp
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Monitor de Campanha Ativa / Recente */}
      {(campaign.active || campaign.status === "completed" || campaign.status === "cancelled") &&
        campaign.total > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                {campaign.active ? (
                  <Loader2 size={20} className="animate-spin text-[#0a192f]" />
                ) : (
                  <CheckCircle2 size={20} className="text-emerald-600" />
                )}
                <div>
                  <h2 className="text-base font-extrabold text-[#0a192f]">
                    {campaign.active
                      ? "Disparo em andamento..."
                      : campaign.status === "completed"
                      ? "Campanha concluída!"
                      : "Campanha cancelada"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {campaign.stats.sent} enviadas · {campaign.stats.failed} falhas ·{" "}
                    {campaign.total} total ({progressPercent}%)
                  </p>
                </div>
              </div>

              {campaign.active && (
                <button
                  onClick={handleCancelCampaign}
                  disabled={isCancelling}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isCancelling ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <StopCircle size={14} />
                  )}
                  Cancelar Disparo
                </button>
              )}
            </div>

            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0a192f] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

      {/* Feedback */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-sm font-bold ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {feedback.text}
        </div>
      )}

      {/* Grid principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Seleção de Destinatários */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0a192f] flex items-center gap-2">
              <Users size={18} className="text-[#d4a373]" />
              Destinatários ({recipients.length})
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="font-bold text-[#0a192f] hover:underline cursor-pointer"
              >
                Selecionar todos
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={handleClearSelection}
                className="font-bold text-slate-400 hover:text-red-600 cursor-pointer"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Filtrar clientes cadastrados..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a192f]/15"
            />
          </div>

          <div className="border border-slate-100 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
            {isLoadingContacts ? (
              <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 size={14} className="animate-spin" /> Carregando clientes...
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Nenhum cliente com telefone encontrado. Você pode digitar números manualmente abaixo.
              </div>
            ) : (
              filteredContacts.map((c, idx) => {
                const phone = getContactPhone(c);
                const checked = selectedPhones.includes(phone);
                return (
                  <button
                    key={c.id ?? c.contact_id ?? idx}
                    type="button"
                    onClick={() => togglePhone(phone)}
                    className={`w-full flex items-center justify-between p-3 text-left transition-colors cursor-pointer ${
                      checked ? "bg-[#0a192f]/5" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-[#0a192f] truncate">
                        {c.name || phone}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{phone}</p>
                    </div>
                    {checked ? (
                      <CheckSquare size={16} className="text-[#0a192f] shrink-0" />
                    ) : (
                      <Square size={16} className="text-slate-300 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Números manuais (opcional — 1 por linha ou separados por vírgula)
            </label>
            <textarea
              rows={3}
              value={manualNumbers}
              onChange={(e) => setManualNumbers(e.target.value)}
              placeholder={"11999998888\n11988887777"}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a192f]/15 resize-none"
            />
          </div>
        </div>

        {/* Composição da Campanha */}
        <form
          onSubmit={handleStartCampaign}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#d4a373]" />
              Templates prontos de campanha:
            </p>
            <div className="flex flex-wrap gap-2">
              {CAMPAIGN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setMessage(tpl.text)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-[#0a192f] hover:bg-[#d4a373]/20 transition-all cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Mensagem da Campanha
            </label>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Escreva a mensagem que será enviada para os destinatários selecionados..."
              required
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a192f]/20 resize-none"
            />
          </div>

          <div className="p-4 rounded-xl bg-[#fdfbf7] border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock size={18} className="text-[#b07d3b]" />
              <div>
                <p className="text-xs font-bold text-[#0a192f]">
                  Intervalo entre envios (anti-bloqueio)
                </p>
                <p className="text-[11px] text-slate-500">
                  Recomendado: 15 a 30 segundos entre cada mensagem.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={3}
                max={120}
                value={delay}
                onChange={(e) => setDelay(Number(e.target.value))}
                className="w-20 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold text-[#0a192f] text-center bg-white"
              />
              <span className="text-xs font-bold text-slate-500">segundos</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isStarting || campaign.active || recipients.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-[#0a192f]/10"
          >
            {isStarting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {campaign.active
              ? "Campanha em andamento..."
              : `Iniciar Disparo (${recipients.length} destinatário${recipients.length === 1 ? "" : "s"})`}
          </button>
        </form>
      </div>
    </div>
  );
}
