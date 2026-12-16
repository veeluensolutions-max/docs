"use client";

import { useState, useEffect, useCallback } from "react";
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

export default function WhatsAppPage() {
  const { socket } = useNotifications();
  const [status, setStatus] = useState<WhatsAppStatus>("IDLE");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const fetchQr = useCallback(async () => {
    try {
      const data = await apiFetch<{ qr?: string; message?: string; status?: string }>("/api/qr");
      if (data?.qr) {
        setQrCode(data.qr);
        setStatus("QR_READY");
        setErrorMessage(null);
      }
    } catch {
      // QR ainda não disponível — o polling ou Socket.IO atualizará quando estiver pronto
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
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Não foi possível verificar o status do WhatsApp.";
      setErrorMessage(message);
      setStatus("ERROR");
    } finally {
      setIsLoading(false);
    }
  }, [fetchQr]);

  // Carrega status inicial
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Escuta atualizações em tempo real via Socket.IO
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
      }
      if (payload.error) {
        setErrorMessage(payload.error);
      }
      setIsLoading(false);
    };

    socket.on("whatsapp_status", handleStatusUpdate);
    return () => {
      socket.off("whatsapp_status", handleStatusUpdate);
    };
  }, [socket]);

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
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
              <MessageSquare size={24} />
            </span>
            Conexão WhatsApp
          </h1>
          <p className="text-slate-500 mt-1">
            Conecte seu número do WhatsApp para receber mensagens e ativar o atendimento integrado.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {renderStatusBadge()}
          <button
            onClick={handleReconnect}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-200 text-[#0a192f] hover:bg-slate-50 transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Erro */}
      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Atenção</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Conteúdo principal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card do QR Code / Status */}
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
          ) : status === "CONNECTED" ? (
            <div className="space-y-5">
              <div className="w-20 h-20 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={42} className="text-emerald-600" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-[#0a192f]">
                  WhatsApp Conectado!
                </h2>
                <p className="text-slate-500 mt-1 max-w-md text-sm">
                  Sua conta está ativa e sincronizada com o sistema. As mensagens recebidas já
                  estão sendo processadas normalmente.
                </p>
              </div>
              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-700 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isLoggingOut ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <LogOut size={16} />
                )}
                Desconectar WhatsApp
              </button>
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
                <h2 className="text-xl font-bold text-[#0a192f]">
                  WhatsApp desconectado
                </h2>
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

        {/* Card de Instruções */}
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
            A sessão fica salva localmente no servidor e reconecta automaticamente ao reiniciar.
          </div>
        </div>
      </div>
    </div>
  );
}
