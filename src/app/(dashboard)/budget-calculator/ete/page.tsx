"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Droplet,
  Plus,
  Trash2,
  Calculator,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Percent,
  Download,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCompany } from "@/components/company/CompanyContext";
import { ClientSelectorInput, SelectedClientMeta } from "@/components/calculator/ClientSelectorInput";
import { PricingSemaphore } from "@/components/calculator/PricingSemaphore";

interface CostItem {
  id: string;
  description: string;
  category: "CT" | "CL" | "CI";
  unit: string;
  quantity: number;
  unit_value: number;
}

interface PricingEval {
  pv: number;
  taxes: number;
  variableExpenses: number;
  profit: number;
  margin: number | null;
  marginPercent: number | null;
}

interface SimulationResult {
  costs: { CT: number; CL: number; CI: number; C: number };
  simulation: {
    breakEven: PricingEval;
    markupTotal: PricingEval;
    markupTechnical: PricingEval;
    targetMargin: PricingEval | null;
    manual: PricingEval | null;
    discounted: PricingEval | null;
  };
}

const formatBRL = (v?: number | null) =>
  typeof v === "number" && Number.isFinite(v)
    ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : "R$ 0,00";

const DEFAULT_ETE_ITEMS: CostItem[] = [
  { id: "e1", description: "Operação / Visitas Técnicas de ETE", category: "CT", unit: "visita", quantity: 8, unit_value: 250 },
  { id: "e2", description: "Responsabilidade Técnica / Engenharia Química", category: "CT", unit: "mês", quantity: 1, unit_value: 1200 },
  { id: "e3", description: "Insumos Químicos (coagulante, floculante, pH)", category: "CT", unit: "lote", quantity: 1, unit_value: 1500 },
  { id: "e4", description: "Análises Laboratoriais (DBO, DQO, pH, Sólidos)", category: "CT", unit: "coleta", quantity: 2, unit_value: 450 },
  { id: "e5", description: "Deslocamento / Logística Operacional", category: "CL", unit: "mês", quantity: 1, unit_value: 400 },
];

export default function EteCalculatorPage() {
  const router = useRouter();
  const { activeCompany } = useCompany();

  // Cliente & Parâmetros da ETE
  const [customerName, setCustomerName] = useState("");
  const [selectedClientMeta, setSelectedClientMeta] = useState<SelectedClientMeta | null>(null);
  const [customerCnpj, setCustomerCnpj] = useState("");
  const [unitCity, setUnitCity] = useState("");
  const [unitUf, setUnitUf] = useState("CE");
  const [flowRateM3Day, setFlowRateM3Day] = useState<number>(50);
  const [treatmentType, setTreatmentType] = useState("Físico-Químico + Biológico");
  const [monthlyVisits, setMonthlyVisits] = useState<number>(8);
  const [monthlyLabs, setMonthlyLabs] = useState<number>(2);
  const [contractModel, setContractModel] = useState("Mensal (Operação Contínua)");

  // Custos
  const [items, setItems] = useState<CostItem[]>(DEFAULT_ETE_ITEMS);

  // Parâmetros Fiscais e Margens
  const [taxRatePct, setTaxRatePct] = useState<number>(28);
  const [variableRatePct, setVariableRatePct] = useState<number>(0);
  const [markupPct, setMarkupPct] = useState<number>(100);
  const [targetMarginPct, setTargetMarginPct] = useState<number>(30);
  const [manualPrice, setManualPrice] = useState<string>("");
  const [discountValue, setDiscountValue] = useState<number>(0);

  // Simulação determinística
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setTaxRatePct(Math.round(Number(activeCompany.default_tax_rate || 0.28) * 10000) / 100);
    setVariableRatePct(Math.round(Number(activeCompany.default_variable_rate || 0) * 10000) / 100);
  }, [activeCompany]);

  const runSimulation = useCallback(async () => {
    setIsSimulating(true);
    setSimError(null);
    try {
      const res = await apiFetch<SimulationResult>("/v1/noise-heat/simulate", {
        method: "POST",
        bodyData: {
          items: items.map((it) => ({
            description: it.description,
            category: it.category,
            unit: it.unit,
            quantity: Number(it.quantity) || 0,
            unit_value: Number(it.unit_value) || 0,
          })),
          t: Number(taxRatePct) / 100,
          v: Number(variableRatePct) / 100,
          L: Number(markupPct) / 100,
          m: Number(targetMarginPct) / 100,
          manualPrice: manualPrice.trim() !== "" ? Number(manualPrice) : null,
          discountValue: Number(discountValue) || 0,
        },
      });
      setSimResult(res);
    } catch (err: unknown) {
      setSimError(err instanceof Error ? err.message : "Erro ao calcular precificação.");
      setSimResult(null);
    } finally {
      setIsSimulating(false);
    }
  }, [items, taxRatePct, variableRatePct, markupPct, targetMarginPct, manualPrice, discountValue]);

  useEffect(() => {
    const timer = setTimeout(() => runSimulation(), 250);
    return () => clearTimeout(timer);
  }, [runSimulation]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: String(Date.now()), description: "Novo item ETE", category: "CT", unit: "un", quantity: 1, unit_value: 0 },
    ]);
  };

  const updateItem = (id: string, field: keyof CostItem, value: string | number) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const applyEtePreset = (porte: "pequeno" | "medio" | "grande") => {
    if (porte === "pequeno") {
      setFlowRateM3Day(20);
      setMonthlyVisits(4);
      setMonthlyLabs(1);
      setItems([
        { id: "ep1", description: "Operação / Visitas Técnicas de ETE", category: "CT", unit: "visita", quantity: 4, unit_value: 250 },
        { id: "ep2", description: "Responsabilidade Técnica / Engenharia Química", category: "CT", unit: "mês", quantity: 1, unit_value: 900 },
        { id: "ep3", description: "Insumos Químicos (lote pequeno)", category: "CT", unit: "lote", quantity: 1, unit_value: 800 },
        { id: "ep4", description: "Análises Laboratoriais (DBO/DQO/pH)", category: "CT", unit: "coleta", quantity: 1, unit_value: 450 },
        { id: "ep5", description: "Deslocamento / Logística", category: "CL", unit: "mês", quantity: 1, unit_value: 250 },
      ]);
    } else if (porte === "medio") {
      setFlowRateM3Day(50);
      setMonthlyVisits(8);
      setMonthlyLabs(2);
      setItems(DEFAULT_ETE_ITEMS);
    } else {
      setFlowRateM3Day(120);
      setMonthlyVisits(16);
      setMonthlyLabs(4);
      setItems([
        { id: "eg1", description: "Operação / Visitas Técnicas de ETE", category: "CT", unit: "visita", quantity: 16, unit_value: 250 },
        { id: "eg2", description: "Responsabilidade Técnica / Engenharia Química", category: "CT", unit: "mês", quantity: 1, unit_value: 1800 },
        { id: "eg3", description: "Insumos Químicos (lote industrial)", category: "CT", unit: "lote", quantity: 1, unit_value: 3200 },
        { id: "eg4", description: "Análises Laboratoriais Completas", category: "CT", unit: "coleta", quantity: 4, unit_value: 450 },
        { id: "eg5", description: "Deslocamento / Logística", category: "CL", unit: "mês", quantity: 1, unit_value: 650 },
      ]);
    }
    setFeedback({ type: "ok", text: `Pacote ETE ${porte === "pequeno" ? "Pequeno" : porte === "medio" ? "Médio" : "Grande"} Porte aplicado!` });
  };

  const handleExportInternalCsv = () => {
    if (!simResult) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows: string[][] = [
      ["RELATÓRIO GERENCIAL INTERNO — GESTÃO DE ETE (CONFIDENCIAL)"],
      ["Empresa", activeCompany.name],
      ["Cliente / Unidade", customerName || "Não informado"],
      ["CNPJ", customerCnpj || ""],
      ["Local", `${unitCity}/${unitUf}`],
      ["Vazão Média", `${flowRateM3Day} m³/dia`],
      ["Tratamento", treatmentType],
      ["Modalidade", contractModel],
      [],
      ["MEMÓRIA DE CUSTOS"],
      ["Descrição", "Grupo", "Unidade", "Qtd", "Unitário (R$)", "Subtotal (R$)"],
      ...items.map((it) => [
        it.description,
        it.category,
        it.unit,
        String(it.quantity),
        it.unit_value.toFixed(2),
        ((Number(it.quantity) || 0) * (Number(it.unit_value) || 0)).toFixed(2),
      ]),
      ["CUSTO TOTAL (C)", "", "", "", "", simResult.costs.C.toFixed(2)],
      [],
      ["SIMULAÇÃO COMERCIAL"],
      ["Cenário", "Preço Venda (R$)", "Tributos (R$)", "Lucro (R$)", "Margem (%)"],
      [
        "Ponto de Equilíbrio (PE)",
        simResult.simulation.breakEven.pv.toFixed(2),
        simResult.simulation.breakEven.taxes.toFixed(2),
        simResult.simulation.breakEven.profit.toFixed(2),
        String(simResult.simulation.breakEven.marginPercent ?? 0),
      ],
      ...(simResult.simulation.targetMargin
        ? [[
            `Margem-Alvo (${targetMarginPct}%)`,
            simResult.simulation.targetMargin.pv.toFixed(2),
            simResult.simulation.targetMargin.taxes.toFixed(2),
            simResult.simulation.targetMargin.profit.toFixed(2),
            String(simResult.simulation.targetMargin.marginPercent ?? 0),
          ]]
        : []),
      [
        `Markup Geral (${markupPct}%)`,
        simResult.simulation.markupTotal.pv.toFixed(2),
        simResult.simulation.markupTotal.taxes.toFixed(2),
        simResult.simulation.markupTotal.profit.toFixed(2),
        String(simResult.simulation.markupTotal.marginPercent ?? 0),
      ],
    ];

    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-ete-${(customerName || "orcamento").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateProposal = async () => {
    if (!customerName.trim()) {
      setFeedback({ type: "err", text: "Informe o nome do cliente/unidade antes de gerar a proposta." });
      return;
    }
    if (!simResult) {
      setFeedback({ type: "err", text: "Corrija os parâmetros de cálculo antes de gerar a proposta." });
      return;
    }

    setIsGenerating(true);
    setFeedback(null);
    try {
      const chosenEval =
        simResult.simulation.discounted ||
        simResult.simulation.manual ||
        simResult.simulation.targetMargin ||
        simResult.simulation.markupTotal;

      const finalPv = chosenEval.pv;
      const proposalTitle = `Proposta Gestão de ETE - ${customerName.trim()}`;

      const externalDocPayload = {
        id: "",
        title: proposalTitle,
        client: customerName.trim(),
        company: activeCompany.name,
        type: "Proposta Técnica",
        service: "Gestão de ETE",
        value: formatBRL(finalPv),
        date: new Date().toLocaleDateString("pt-BR"),
        status: "Rascunho",
        version: 1,
        details: {
          title: proposalTitle,
          company: activeCompany.name,
          type: "Proposta Técnica",
          service: "Gestão de ETE",
          clientName: customerName.trim(),
          clientPhone: selectedClientMeta?.phone || "",
          clientEmail: selectedClientMeta?.email || "",
          clientContact: selectedClientMeta?.contact_person || "",
          clientCnpj: customerCnpj.trim(),
          clientAddress: unitCity ? `${unitCity}/${unitUf}` : "",
          objective: `Gestão operacional, monitoramento físico-químico e biológico e responsabilidade técnica da Estação de Tratamento de Efluentes (ETE) com vazão estimada de ${flowRateM3Day} m³/dia (${treatmentType}) na unidade ${customerName.trim()}, modalidade ${contractModel}.`,
          scope: `Execução de ${monthlyVisits} visita(s) técnica(s) mensais, controle de dosagem de insumos químicos, acompanhamento de ${monthlyLabs} campanha(s) de análises laboratoriais (CONAMA 430 / normas estaduais) e emissão de relatórios mensais de conformidade ambiental.`,
          activities: [
            `Operação e monitoramento de ETE (${flowRateM3Day} m³/dia — ${treatmentType})`,
            `Realização de ${monthlyVisits} visita(s) técnica(s) por mês`,
            `Acompanhamento de ${monthlyLabs} coleta(s) e laudo(s) laboratorial(is) mensais`,
            "Emissão de relatório técnico mensal de desempenho e conformidade",
          ],
          deadline: "Início imediato após aprovação comercial",
          validity: "15 dias",
          paymentTerms: "Faturamento mensal com vencimento em 15 dias após emissão da NF.",
          observations: "Reformas civis, substituição de bombas/sopradores e destinação final de lodo são orçados à parte quando necessários.",
          status: "Rascunho",
          items: [
            {
              description: `Gestão Operacional e Técnica de ETE (${flowRateM3Day} m³/dia — ${contractModel})`,
              quantity: 1,
              unit: contractModel.toLowerCase().includes("mensal") ? "mês" : "serviço",
              unitValue: finalPv,
              total: finalPv,
            },
          ],
        },
      };

      const createdDoc = await apiFetch<any>("/v1/documents", {
        method: "POST",
        bodyData: {
          title: proposalTitle,
          content: JSON.stringify(externalDocPayload),
          status: "Rascunho",
        },
      });

      router.push(`/documents/${createdDoc.id}/preview`);
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao gerar proposta de Gestão de ETE.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href="/budget-calculator"
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-[#0a192f] transition-all mt-0.5"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-[#0a192f] tracking-tight flex items-center gap-2.5">
              <Droplet size={24} className="text-[#d4a373]" />
              Calculadora de Gestão de ETE
            </h1>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Dimensionamento operacional, insumos químicos, análises laboratoriais e formação de preço ({activeCompany.name}).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportInternalCsv}
            disabled={!simResult}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Download size={14} />
            Relatório Interno (CSV)
          </button>
          <button
            type="button"
            onClick={handleGenerateProposal}
            disabled={isGenerating || !simResult}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer shadow-md"
          >
            {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
            Gerar Proposta (PDF + WhatsApp)
          </button>
        </div>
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
        {/* Esquerda: Dados Técnicos + Planilha */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
                1. Cliente e Parâmetros da ETE
              </h2>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Pacote:</span>
                {(["pequeno", "medio", "grande"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyEtePreset(p)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-[#0a192f] hover:bg-[#d4a373]/25 transition-colors cursor-pointer"
                  >
                    {p === "pequeno" ? "Pequeno" : p === "medio" ? "Médio" : "Grande"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Cliente / Unidade *</label>
                <ClientSelectorInput
                  value={customerName}
                  onChange={(name, meta) => {
                    setCustomerName(name);
                    if (meta) setSelectedClientMeta(meta);
                  }}
                  placeholder="Ex: Indústria Alimentícia XYZ"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">CNPJ</label>
                <input
                  type="text"
                  value={customerCnpj}
                  onChange={(e) => setCustomerCnpj(e.target.value)}
                  placeholder="00.000.000/0000-00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Município / UF</label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={unitCity}
                    onChange={(e) => setUnitCity(e.target.value)}
                    placeholder="Fortaleza"
                    className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    maxLength={2}
                    value={unitUf}
                    onChange={(e) => setUnitUf(e.target.value.toUpperCase())}
                    className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-semibold uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Modalidade</label>
                <select
                  value={contractModel}
                  onChange={(e) => setContractModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                >
                  <option value="Mensal (Operação Contínua)">Mensal (Operação Contínua)</option>
                  <option value="Diagnóstico / Adequação Pontual">Diagnóstico / Adequação Pontual</option>
                  <option value="Implantação / Projeto de ETE">Implantação / Projeto de ETE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Vazão (m³/dia)</label>
                <input
                  type="number"
                  min={1}
                  value={flowRateM3Day}
                  onChange={(e) => setFlowRateM3Day(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Visitas / Mês</label>
                <input
                  type="number"
                  min={1}
                  value={monthlyVisits}
                  onChange={(e) => setMonthlyVisits(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Análises Lab / Mês</label>
                <input
                  type="number"
                  min={0}
                  value={monthlyLabs}
                  onChange={(e) => setMonthlyLabs(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Tratamento</label>
                <select
                  value={treatmentType}
                  onChange={(e) => setTreatmentType(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                >
                  <option value="Físico-Químico + Biológico">Físico-Químico + Bio</option>
                  <option value="Biológico (Lodos Ativados)">Biológico (Lodos)</option>
                  <option value="Físico-Químico">Físico-Químico</option>
                  <option value="MBBR / MBR">MBBR / MBR</option>
                </select>
              </div>
            </div>
          </div>

          {/* Planilha de Custos */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
                2. Planilha de Custos Operacionais (CT, CL e CI)
              </h2>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-[#0a192f] hover:bg-slate-200 cursor-pointer"
              >
                <Plus size={14} /> Adicionar Item
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px]">
                    <th className="py-2 text-left">Descrição</th>
                    <th className="py-2 text-left w-20">Grupo</th>
                    <th className="py-2 text-right w-16">Qtd</th>
                    <th className="py-2 text-right w-24">Unitário (R$)</th>
                    <th className="py-2 text-right w-24">Subtotal</th>
                    <th className="py-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={it.description}
                          onChange={(e) => updateItem(it.id, "description", e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={it.category}
                          onChange={(e) => updateItem(it.id, "category", e.target.value)}
                          className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                        >
                          <option value="CT">CT</option>
                          <option value="CL">CL</option>
                          <option value="CI">CI</option>
                        </select>
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={it.quantity}
                          onChange={(e) => updateItem(it.id, "quantity", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right font-bold"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.unit_value}
                          onChange={(e) => updateItem(it.id, "unit_value", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right font-bold"
                        />
                      </td>
                      <td className="py-2 text-right font-extrabold text-[#0a192f]">
                        {formatBRL((Number(it.quantity) || 0) * (Number(it.unit_value) || 0))}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {simResult && (
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Técnico (CT)</p>
                  <p className="text-sm font-black text-[#0a192f]">{formatBRL(simResult.costs.CT)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Logística (CL)</p>
                  <p className="text-sm font-black text-[#0a192f]">{formatBRL(simResult.costs.CL)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Indiretos (CI)</p>
                  <p className="text-sm font-black text-[#0a192f]">{formatBRL(simResult.costs.CI)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
                  <p className="text-[10px] font-bold uppercase opacity-80">Custo Total (C)</p>
                  <p className="text-sm font-black">{formatBRL(simResult.costs.C)}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Direita: Parâmetros e Simulador */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-1.5">
              <Percent size={15} className="text-[#d4a373]" />
              3. Parâmetros Fiscais e Margens
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Tributos t (%)</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  step="0.1"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Variáveis v (%)</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  step="0.1"
                  value={variableRatePct}
                  onChange={(e) => setVariableRatePct(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Markup L (%)</label>
                <input
                  type="number"
                  min={0}
                  value={markupPct}
                  onChange={(e) => setMarkupPct(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Margem-Alvo m (%)</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  step="0.5"
                  value={targetMarginPct}
                  onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Preço Manual (R$)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualPrice}
                  onChange={(e) => setManualPrice(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Desconto (R$)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-1.5">
                <Calculator size={15} className="text-[#d4a373]" />
                4. Simulador Comercial
              </h2>
              {isSimulating && <Loader2 size={14} className="animate-spin text-slate-400" />}
            </div>

            {simError ? (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                {simError}
              </div>
            ) : simResult ? (
              <div className="space-y-3 text-xs">
                {(() => {
                  const activeEval =
                    simResult.simulation.discounted ||
                    simResult.simulation.manual ||
                    simResult.simulation.targetMargin ||
                    simResult.simulation.markupTotal;
                  return (
                    <PricingSemaphore
                      marginPercent={activeEval.marginPercent}
                      pv={activeEval.pv}
                      label="Preço ativo da proposta"
                    />
                  );
                })()}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-slate-600">Ponto de Equilíbrio (PE)</p>
                    <p className="text-[11px] text-slate-400">Tributos: {formatBRL(simResult.simulation.breakEven.taxes)}</p>
                  </div>
                  <p className="text-base font-black text-[#0a192f]">{formatBRL(simResult.simulation.breakEven.pv)}</p>
                </div>

                {simResult.simulation.targetMargin && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-emerald-900">Alvo Margem {targetMarginPct}%</p>
                      <p className="text-[11px] text-emerald-700">
                        Lucro: {formatBRL(simResult.simulation.targetMargin.profit)}
                      </p>
                    </div>
                    <p className="text-base font-black text-emerald-900">
                      {formatBRL(simResult.simulation.targetMargin.pv)}
                    </p>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-[#0a192f] text-white flex justify-between items-center">
                  <div>
                    <p className="font-bold text-[#d4a373]">Markup {markupPct}% sobre Custo</p>
                    <p className="text-[11px] text-slate-300">
                      Lucro: {formatBRL(simResult.simulation.markupTotal.profit)} · Margem: {simResult.simulation.markupTotal.marginPercent}%
                    </p>
                  </div>
                  <p className="text-base font-black text-white">{formatBRL(simResult.simulation.markupTotal.pv)}</p>
                </div>

                {simResult.simulation.manual && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-amber-900">Preço Manual</span>
                      <span className="font-black text-amber-900">{formatBRL(simResult.simulation.manual.pv)}</span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Lucro: {formatBRL(simResult.simulation.manual.profit)} · Margem: {simResult.simulation.manual.marginPercent}%
                    </p>
                    {simResult.simulation.discounted && (
                      <div className="pt-1.5 border-t border-amber-200 flex justify-between items-center font-bold text-amber-950">
                        <span>Após Desconto ({formatBRL(discountValue)})</span>
                        <span>{formatBRL(simResult.simulation.discounted.pv)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
