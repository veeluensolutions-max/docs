"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Bot,
  Save,
  Sparkles,
  Globe,
  Trash2,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCompany } from "@/components/company/CompanyContext";

interface KnowledgeItem {
  name: string;
}

const PROMPT_TEMPLATES = [
  {
    label: "Vendedor Veeluen Solutions",
    text: "Você é o consultor comercial da Veeluen Solutions. Atenda leads no WhatsApp com cordialidade, objetividade e foco técnico em Energia Solar Fotovoltaica, Gestão de ETE, NR-13 e Higiene Ocupacional (Ruído e Calor). Colete nome da empresa, cidade/UF e consumo ou demanda principal para prepararmos um orçamento personalizado.",
  },
  {
    label: "Consultor Excelência Ambiental",
    text: "Você é o especialista comercial da Excelência Ambiental. Atenda clientes no WhatsApp com clareza e autoridade técnica em Ruído e Calor (NHO 01 / NHO 06 / NR-15), Consultoria Ambiental (Licenciamentos, PGRS, Outorgas), Transporte de Resíduos (MTR/CDF) e ESG & Carbono. Qualifique o porte da unidade, município/UF e urgência.",
  },
];

export default function AgentPage() {
  const { activeCompany } = useCompany();

  const [isActive, setIsActive] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Importar URL
  const [urlInput, setUrlInput] = useState("");
  const [isImportingUrl, setIsImportingUrl] = useState(false);

  // Teste ao vivo
  const [testMessage, setTestMessage] = useState("");
  const [testHistory, setTestHistory] = useState<{ role: "user" | "bot"; text: string }[]>([]);
  const [isTesting, setIsTesting] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadConfig = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiFetch<any>("/api/agent/config");
      if (data) {
        setIsActive(data.isActive ?? data.is_active ?? true);
        setSystemPrompt(data.systemPrompt ?? data.system_prompt ?? data.prompt ?? "");
        const kb = data.knowledgeBase ?? data.knowledge_base ?? data.files ?? [];
        if (Array.isArray(kb)) {
          setKnowledge(kb.map((item: any) => (typeof item === "string" ? { name: item } : { name: item.name || String(item) })));
        }
      }
    } catch {
      // mantém estado inicial
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      await apiFetch("/api/agent/config", {
        method: "POST",
        bodyData: {
          isActive,
          is_active: isActive ? 1 : 0,
          systemPrompt,
          system_prompt: systemPrompt,
          prompt: systemPrompt,
        },
      });
      setFeedback({ type: "ok", text: "Configuração do Agente de IA salva com sucesso!" });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar configuração do Agente.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setIsImportingUrl(true);
    setFeedback(null);
    try {
      await apiFetch("/api/agent/url", {
        method: "POST",
        bodyData: { url: urlInput.trim() },
      });
      setKnowledge((prev) => [{ name: urlInput.trim() }, ...prev]);
      setUrlInput("");
      setFeedback({ type: "ok", text: "Conteúdo do site adicionado à base de conhecimento!" });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao importar URL.",
      });
    } finally {
      setIsImportingUrl(false);
    }
  };

  const handleRemoveKnowledge = async (name: string) => {
    try {
      await apiFetch(`/api/agent/knowledge/${encodeURIComponent(name)}`, { method: "DELETE" });
      setKnowledge((prev) => prev.filter((k) => k.name !== name));
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao remover conhecimento.",
      });
    }
  };

  const handleTestAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testMessage.trim()) return;
    const msg = testMessage.trim();
    setTestHistory((prev) => [...prev, { role: "user", text: msg }]);
    setTestMessage("");
    setIsTesting(true);
    try {
      const res = await apiFetch<any>("/api/agent/test", {
        method: "POST",
        bodyData: { message: msg },
      });
      const reply = res?.reply || res?.response || res?.text || JSON.stringify(res);
      setTestHistory((prev) => [...prev, { role: "bot", text: reply }]);
    } catch (err: unknown) {
      setTestHistory((prev) => [
        ...prev,
        {
          role: "bot",
          text: `Erro ao testar IA: ${err instanceof Error ? err.message : "falha de conexão"}`,
        },
      ]);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
              <Bot size={24} />
            </span>
            Agente de IA (Gemini)
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Configure o atendimento automático no WhatsApp, base de conhecimento e teste respostas em tempo real ({activeCompany.name}).
          </p>
        </div>

        <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 shadow-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
          <span className="text-xs font-extrabold text-[#0a192f]">
            {isActive ? "Agente Ativo no WhatsApp" : "Agente Pausado"}
          </span>
        </label>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-2xl text-xs font-bold ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Esquerda: Prompt + Base de Conhecimento */}
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={handleSaveConfig}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
                <Sparkles size={16} className="text-[#d4a373]" />
                Instruções do Agente (Prompt)
              </h2>
              <div className="flex items-center gap-2">
                {PROMPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setSystemPrompt(tpl.text)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-[#0a192f] hover:bg-[#d4a373]/20 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">Carregando configuração...</div>
            ) : (
              <textarea
                rows={7}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Descreva como o Agente de IA deve atender clientes, qualificar leads e apresentar os serviços..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a192f]/20 resize-none"
              />
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-md"
            >
              {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {isSaving ? "Salvando..." : "Salvar Configuração"}
            </button>
          </form>

          {/* Base de Conhecimento */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
              <BookOpen size={16} className="text-[#d4a373]" />
              Base de Conhecimento ({knowledge.length})
            </h2>

            <form onSubmit={handleImportUrl} className="flex gap-2">
              <div className="relative flex-1">
                <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://site-da-empresa.com.br/servicos"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={isImportingUrl}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isImportingUrl ? "Importando..." : "Importar Site"}
              </button>
            </form>

            {knowledge.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Nenhuma fonte de conhecimento cadastrada ainda.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {knowledge.map((k) => (
                  <div key={k.name} className="flex items-center justify-between p-3 text-xs">
                    <span className="font-semibold text-slate-700 truncate pr-3">{k.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveKnowledge(k.name)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remover"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Direita: Simulador de Chat */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-[480px] overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/70">
            <MessageSquare size={16} className="text-[#d4a373]" />
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
              Testar Agente ao Vivo
            </h2>
          </div>

          <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-[#fdfbf7] max-h-[380px]">
            {testHistory.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-12">
                Envie uma mensagem abaixo (ex.: <em>&quot;Quanto custa um laudo de ruído e calor?&quot;</em>) para testar a resposta do Gemini.
              </p>
            ) : (
              testHistory.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-[#0a192f] text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleTestAgent} className="p-3 border-t border-slate-100 flex gap-2 bg-white">
            <input
              type="text"
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              placeholder="Simular mensagem de um cliente..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a192f]/15"
            />
            <button
              type="submit"
              disabled={isTesting || !testMessage.trim()}
              className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373] hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {isTesting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
