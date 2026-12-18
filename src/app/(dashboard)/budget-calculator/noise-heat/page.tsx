"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Thermometer,
  Building2,
  Plus,
  Trash2,
  Calculator,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  Percent,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

interface Company {
  id: number;
  slug: string;
  name: string;
  cnpj?: string;
  default_tax_rate: number;
  default_variable_rate: number;
  primary_color: string;
  accent_color: string;
}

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
  profitabilityPercent: number | null;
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

const DEFAULT_ITEMS: CostItem[] = [
  { id: "1", description: "Técnico de Segurança / Higiene", category: "CT", unit: "dia", quantity: 2, unit_value: 100 },
  { id: "2", description: "Engenharia (análise e revisão)", category: "CT", unit: "hora", quantity: 2, unit_value: 100 },
  { id: "3", description: "Equipamentos (Dosímetros / IBUTG)", category: "CT", unit: "campanha", quantity: 1, unit_value: 1000 },
  { id: "4", description: "Relatórios Técnicos", category: "CT", unit: "conjunto", quantity: 1, unit_value: 200 },
  { id: "5", description: "Transporte / Deslocamento", category: "CL", unit: "verba", quantity: 1, unit_value: 300 },
];

const BOBS_PILOT_ITEMS: CostItem[] = [
  { id: "b1", description: "Técnico", category: "CT", unit: "dia", quantity: 4, unit_value: 100 },
  { id: "b2", description: "Engenharia", category: "CT", unit: "hora", quantity: 2, unit_value: 100 },
  { id: "b3", description: "Equipamentos", category: "CT", unit: "campanha", quantity: 1, unit_value: 1000 },
  { id: "b4", description: "Relatórios", category: "CT", unit: "conjunto", quantity: 1, unit_value: 200 },
  { id: "b5", description: "Transporte interestadual", category: "CL", unit: "ida/volta", quantity: 1, unit_value: 700 },
  { id: "b6", description: "Hospedagem", category: "CL", unit: "noite", quantity: 2, unit_value: 300 },
  { id: "b7", description: "Alimentação", category: "CL", unit: "dia", quantity: 4, unit_value: 100 },
  { id: "b8", description: "Transporte local", category: "CL", unit: "verba", quantity: 1, unit_value: 150 },
  { id: "b9", description: "Equipamentos/bagagem", category: "CL", unit: "verba", quantity: 1, unit_value: 100 },
];

export default function NoiseHeatCalculatorPage() {
  const router = useRouter();

  // Empresas
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number>(1);

  // Cliente & Dimensionamento
  const [customerName, setCustomerName] = useState("");
  const [customerCnpj, setCustomerCnpj] = useState("");
  const [unitCity, setUnitCity] = useState("");
  const [unitUf, setUnitUf] = useState("CE");
  const [workersCount, setWorkersCount] = useState<number>(20);
  const [noiseDosimetries, setNoiseDosimetries] = useState<number>(3);
  const [heatEvaluations, setHeatEvaluations] = useState<number>(2);
  const [fieldDays, setFieldDays] = useState<number>(1);
  const [mobilizationMode, setMobilizationMode] = useState("onibus");

  // Custos
  const [items, setItems] = useState<CostItem[]>(DEFAULT_ITEMS);

  // Parâmetros de Precificação (percentuais exibidos em 0..100 para UX, convertidos para decimal na API)
  const [taxRatePct, setTaxRatePct] = useState<number>(28);
  const [variableRatePct, setVariableRatePct] = useState<number>(0);
  const [markupPct, setMarkupPct] = useState<number>(150);
  const [targetMarginPct, setTargetMarginPct] = useState<number>(30);
  const [manualPrice, setManualPrice] = useState<string>("");
  const [discountValue, setDiscountValue] = useState<number>(0);

  // Resultado da simulação determinística (servidor)
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Ações
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingProposal, setIsGeneratingProposal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Carrega empresas do Supabase
  useEffect(() => {
    apiFetch<Company[]>("/v1/noise-heat/companies")
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCompanies(data);
          setSelectedCompanyId(data[0].id);
          setTaxRatePct(Math.round(Number(data[0].default_tax_rate || 0.28) * 10000) / 100);
          setVariableRatePct(Math.round(Number(data[0].default_variable_rate || 0) * 10000) / 100);
        }
      })
      .catch(() => {
        setCompanies([
          {
            id: 1,
            slug: "veeluen-solutions",
            name: "Veeluen Solutions",
            default_tax_rate: 0.28,
            default_variable_rate: 0,
            primary_color: "#0a192f",
            accent_color: "#d4a373",
          },
          {
            id: 2,
            slug: "excelencia-ambiental",
            name: "Excelência Ambiental",
            default_tax_rate: 0.28,
            default_variable_rate: 0,
            primary_color: "#0f3d2e",
            accent_color: "#10b981",
          },
        ]);
      });
  }, []);

  const selectedCompany = companies.find((c) => c.id === selectedCompanyId) || companies[0];

  const handleSelectCompany = (company: Company) => {
    setSelectedCompanyId(company.id);
    setTaxRatePct(Math.round(Number(company.default_tax_rate || 0.28) * 10000) / 100);
    setVariableRatePct(Math.round(Number(company.default_variable_rate || 0) * 10000) / 100);
  };

  // Executa simulação determinística no servidor sempre que custos/parâmetros mudarem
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
    const timer = setTimeout(() => {
      runSimulation();
    }, 250);
    return () => clearTimeout(timer);
  }, [runSimulation]);

  const handleLoadPilot = () => {
    setCustomerName("MFT – Bob’s Aeroporto de Fortaleza");
    setCustomerCnpj("19.859.870/0070-70");
    setUnitCity("Fortaleza");
    setUnitUf("CE");
    setWorkersCount(24);
    setNoiseDosimetries(3);
    setHeatEvaluations(2);
    setFieldDays(1);
    setMobilizationMode("onibus");
    setItems(BOBS_PILOT_ITEMS);
    setTaxRatePct(28);
    setVariableRatePct(0);
    setMarkupPct(150);
    setTargetMarginPct(30);
    setManualPrice("11480.60");
    setDiscountValue(1500);
    setFeedback({ type: "ok", text: "Caso-piloto Bob’s Fortaleza carregado com sucesso!" });
  };

  const addCostItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        description: "Novo item de custo",
        category: "CT",
        unit: "un",
        quantity: 1,
        unit_value: 0,
      },
    ]);
  };

  const updateCostItem = (id: string, field: keyof CostItem, value: string | number) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
  };

  const removeCostItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleSaveCompanyTax = async () => {
    if (!selectedCompany) return;
    try {
      await apiFetch(`/v1/noise-heat/companies/${selectedCompany.id}`, {
        method: "PUT",
        bodyData: {
          default_tax_rate: Number(taxRatePct) / 100,
          default_variable_rate: Number(variableRatePct) / 100,
        },
      });
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === selectedCompany.id
            ? { ...c, default_tax_rate: Number(taxRatePct) / 100, default_variable_rate: Number(variableRatePct) / 100 }
            : c
        )
      );
      setFeedback({
        type: "ok",
        text: `Alíquota padrão (${taxRatePct}%) salva para ${selectedCompany.name}!`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar alíquota da empresa.",
      });
    }
  };

  const handleSaveBudget = async () => {
    if (!customerName.trim()) {
      setFeedback({ type: "err", text: "Informe o nome do cliente/unidade antes de salvar." });
      return null;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      const saved = await apiFetch<any>("/v1/noise-heat/budgets", {
        method: "POST",
        bodyData: {
          company_id: selectedCompanyId,
          customer_name: customerName.trim(),
          customer_cnpj: customerCnpj.trim(),
          unit_city: unitCity.trim(),
          unit_uf: unitUf.trim().toUpperCase(),
          workers_count: workersCount,
          noise_dosimetries_count: noiseDosimetries,
          heat_evaluations_count: heatEvaluations,
          field_days: fieldDays,
          mobilization_mode: mobilizationMode,
          items,
          tax_rate: Number(taxRatePct) / 100,
          variable_rate: Number(variableRatePct) / 100,
          markup_l: Number(markupPct) / 100,
          target_margin_m: Number(targetMarginPct) / 100,
          manual_price: manualPrice.trim() !== "" ? Number(manualPrice) : null,
          discount_value: Number(discountValue) || 0,
        },
      });
      setFeedback({ type: "ok", text: `Orçamento ${saved.code} salvo com sucesso no Supabase!` });
      return saved;
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao salvar orçamento.",
      });
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  // Gera Proposta Comercial Externa (ZERO custos internos, lucro ou margem!)
  const handleGenerateExternalProposal = async () => {
    if (!customerName.trim()) {
      setFeedback({ type: "err", text: "Informe o nome do cliente/unidade antes de gerar a proposta." });
      return;
    }
    if (!simResult) {
      setFeedback({ type: "err", text: "Corrija os parâmetros de cálculo antes de gerar a proposta." });
      return;
    }

    setIsGeneratingProposal(true);
    setFeedback(null);
    try {
      await handleSaveBudget();

      const chosenEval =
        simResult.simulation.discounted ||
        simResult.simulation.manual ||
        simResult.simulation.targetMargin ||
        simResult.simulation.markupTotal;

      const finalPv = chosenEval.pv;
      const companyName = selectedCompany?.name || "Veeluen Solutions";
      const proposalTitle = `Proposta Ruído e Calor - ${customerName.trim()}`;

      // Proposta externa limpa — NUNCA expõe CT, CL, CI, tributos ou margem interna!
      const externalDocPayload = {
        id: "",
        title: proposalTitle,
        client: customerName.trim(),
        company: companyName,
        type: "Proposta Técnica",
        service: "Higiene Ocupacional (Ruído e Calor)",
        value: formatBRL(finalPv),
        date: new Date().toLocaleDateString("pt-BR"),
        status: "Rascunho",
        version: 1,
        details: {
          title: proposalTitle,
          company: companyName,
          type: "Proposta Técnica",
          service: "Higiene Ocupacional (Ruído e Calor)",
          clientName: customerName.trim(),
          clientCnpj: customerCnpj.trim(),
          clientAddress: unitCity ? `${unitCity}/${unitUf}` : "",
          objective: `Execução de avaliações quantitativas de exposição ocupacional a Ruído (${noiseDosimetries} dosimetria(s) conforme NHO 01 / NR-15) e Calor (${heatEvaluations} avaliação(ões) de IBUTG conforme NHO 06 / NR-15) para a unidade ${customerName.trim()} (${workersCount} trabalhadores), emitida por ${companyName}.`,
          scope: `Planejamento técnico, mobilização de equipe e instrumentação calibrada (${fieldDays} dia(s) de campo), execução de ${noiseDosimetries} dosimetria(s) de ruído ocupacional e ${heatEvaluations} avaliação(ões) quantitativa(s) de sobrecarga térmica (IBUTG), tratamento de dados e emissão de relatório técnico conclusivo.`,
          activities: [
            "Planejamento de amostragem e validação de Grupos de Exposição Similar (GES)",
            `Execução de ${noiseDosimetries} dosimetria(s) ocupacional(is) de ruído (NHO 01 / NR-15)`,
            `Execução de ${heatEvaluations} avaliação(ões) de exposição ocupacional ao calor IBUTG (NHO 06 / NR-15)`,
            "Emissão de relatório técnico com certificados de calibração vigentes",
          ],
          deadline: "15 dias úteis após conclusão das medições de campo",
          validity: "15 dias",
          paymentTerms: "50% na aprovação e 50% na entrega do relatório técnico.",
          observations: "PGR, LTCAT, PCMSO, AEP/AET e laudos adicionais não estão inclusos salvo contratação expressa.",
          status: "Rascunho",
          items: [
            {
              description: `Avaliação Quantitativa de Ruído (${noiseDosimetries} dosimetrias) e Calor IBUTG (${heatEvaluations} medições) — ${companyName}`,
              quantity: 1,
              unit: "serviço",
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
        text: err instanceof Error ? err.message : "Erro ao gerar proposta comercial.",
      });
    } finally {
      setIsGeneratingProposal(false);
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
              <Thermometer size={24} className="text-[#d4a373]" />
              Calculadora de Ruído e Calor (SST)
            </h1>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Engenharia de custos determinística (NHO 01 / NHO 06 / NR-15) — qualquer funcionário pode calcular e gerar a proposta.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleLoadPilot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-all cursor-pointer"
          >
            <Sparkles size={14} />
            Carregar Piloto (Bob’s Fortaleza)
          </button>
          <button
            type="button"
            onClick={handleSaveBudget}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-[#0a192f] hover:bg-slate-50 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Salvar Cálculo
          </button>
          <button
            type="button"
            onClick={handleGenerateExternalProposal}
            disabled={isGeneratingProposal || !simResult}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer shadow-md"
          >
            {isGeneratingProposal ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FileText size={14} />
            )}
            Gerar Proposta (PDF + WhatsApp)
          </button>
        </div>
      </div>

      {/* Feedback */}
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

      {/* Seletor Multiempresa */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Building2 size={18} className="text-[#0a192f]" />
            <div>
              <h2 className="text-sm font-extrabold text-[#0a192f]">Empresa Executora</h2>
              <p className="text-[11px] text-slate-500">
                Cada empresa define sua própria alíquota tributária e identidade na proposta.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {companies.map((comp) => {
              const active = comp.id === selectedCompanyId;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => handleSelectCompany(comp)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#0a192f] text-[#d4a373] border-[#0a192f] shadow-md"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {comp.name} ({Math.round(Number(comp.default_tax_rate) * 100)}%)
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Esquerda: Dados + Planilha de Custos */}
        <div className="lg:col-span-7 space-y-6">
          {/* Bloco 1: Cliente e Dimensionamento */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
              1. Cliente, Unidade e Dimensionamento Técnico
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Cliente / Unidade *</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex: MFT – Bob’s Aeroporto"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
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
                <label className="block text-xs font-bold text-slate-600 mb-1">Município</label>
                <input
                  type="text"
                  value={unitCity}
                  onChange={(e) => setUnitCity(e.target.value)}
                  placeholder="Ex: Fortaleza"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">UF</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={unitUf}
                    onChange={(e) => setUnitUf(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mobilização</label>
                  <select
                    value={mobilizationMode}
                    onChange={(e) => setMobilizationMode(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                  >
                    <option value="onibus">Ônibus</option>
                    <option value="aviao">Avião</option>
                    <option value="carro">Carro próprio</option>
                    <option value="parceiro">Parceiro local</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Trabalhadores</label>
                <input
                  type="number"
                  min={1}
                  value={workersCount}
                  onChange={(e) => setWorkersCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Dosimetrias (Ruído)</label>
                <input
                  type="number"
                  min={0}
                  value={noiseDosimetries}
                  onChange={(e) => setNoiseDosimetries(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Calor (IBUTG)</label>
                <input
                  type="number"
                  min={0}
                  value={heatEvaluations}
                  onChange={(e) => setHeatEvaluations(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Dias de Campo</label>
                <input
                  type="number"
                  min={1}
                  value={fieldDays}
                  onChange={(e) => setFieldDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Bloco 2: Planilha de Custos (CT / CL / CI) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
                2. Planilha de Custos (CT, CL e CI)
              </h2>
              <button
                type="button"
                onClick={addCostItem}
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
                          onChange={(e) => updateCostItem(it.id, "description", e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={it.category}
                          onChange={(e) => updateCostItem(it.id, "category", e.target.value)}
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
                          onChange={(e) => updateCostItem(it.id, "quantity", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right font-bold"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.unit_value}
                          onChange={(e) => updateCostItem(it.id, "unit_value", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right font-bold"
                        />
                      </td>
                      <td className="py-2 text-right font-extrabold text-[#0a192f]">
                        {formatBRL((Number(it.quantity) || 0) * (Number(it.unit_value) || 0))}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeCostItem(it.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remover item"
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

        {/* Direita: Parâmetros Fiscais + Simulador Comercial */}
        <div className="lg:col-span-5 space-y-6">
          {/* Parâmetros */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-1.5">
                <Percent size={15} className="text-[#d4a373]" />
                3. Parâmetros Fiscais e Margens
              </h2>
              <button
                type="button"
                onClick={handleSaveCompanyTax}
                className="text-[11px] font-bold text-[#0a192f] underline hover:text-[#d4a373] cursor-pointer"
              >
                Salvar alíquota na empresa
              </button>
            </div>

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
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Markup s/ Custo L (%)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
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

          {/* Resultados do Motor Determinístico */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-1.5">
                <Calculator size={15} className="text-[#d4a373]" />
                4. Simulador Comercial (Servidor)
              </h2>
              {isSimulating && <Loader2 size={14} className="animate-spin text-slate-400" />}
            </div>

            {simError ? (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                {simError}
              </div>
            ) : simResult ? (
              <div className="space-y-3 text-xs">
                {/* Ponto de Equilíbrio */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-slate-600">Ponto de Equilíbrio (PE)</p>
                    <p className="text-[11px] text-slate-400">
                      Tributos: {formatBRL(simResult.simulation.breakEven.taxes)} · Lucro: R$ 0,00
                    </p>
                  </div>
                  <p className="text-base font-black text-[#0a192f]">
                    {formatBRL(simResult.simulation.breakEven.pv)}
                  </p>
                </div>

                {/* Margem-Alvo */}
                {simResult.simulation.targetMargin && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-emerald-900">
                        Alvo Margem {targetMarginPct}% sobre Venda
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Tributos: {formatBRL(simResult.simulation.targetMargin.taxes)} · Lucro:{" "}
                        {formatBRL(simResult.simulation.targetMargin.profit)}
                      </p>
                    </div>
                    <p className="text-base font-black text-emerald-900">
                      {formatBRL(simResult.simulation.targetMargin.pv)}
                    </p>
                  </div>
                )}

                {/* Markup Técnico */}
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-blue-900">
                      Markup {markupPct}% só sobre CT
                    </p>
                    <p className="text-[11px] text-blue-700">
                      Lucro: {formatBRL(simResult.simulation.markupTechnical.profit)} · Margem:{" "}
                      {simResult.simulation.markupTechnical.marginPercent}%
                    </p>
                  </div>
                  <p className="text-base font-black text-blue-900">
                    {formatBRL(simResult.simulation.markupTechnical.pv)}
                  </p>
                </div>

                {/* Markup Geral */}
                <div className="p-3.5 rounded-xl bg-[#0a192f] text-white flex justify-between items-center">
                  <div>
                    <p className="font-bold text-[#d4a373]">
                      Markup {markupPct}% sobre Custo Total
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Lucro: {formatBRL(simResult.simulation.markupTotal.profit)} · Margem:{" "}
                      {simResult.simulation.markupTotal.marginPercent}%
                    </p>
                  </div>
                  <p className="text-base font-black text-white">
                    {formatBRL(simResult.simulation.markupTotal.pv)}
                  </p>
                </div>

                {/* Preço Manual & Desconto */}
                {simResult.simulation.manual && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-amber-900">Preço Manual</span>
                      <span className="font-black text-amber-900">
                        {formatBRL(simResult.simulation.manual.pv)}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Tributos: {formatBRL(simResult.simulation.manual.taxes)} · Lucro:{" "}
                      {formatBRL(simResult.simulation.manual.profit)} · Margem:{" "}
                      {simResult.simulation.manual.marginPercent}%
                    </p>
                    {simResult.simulation.discounted && (
                      <div className="pt-2 border-t border-amber-200/70">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-amber-950">
                            Após Desconto ({formatBRL(discountValue)})
                          </span>
                          <span className="font-black text-amber-950">
                            {formatBRL(simResult.simulation.discounted.pv)}
                          </span>
                        </div>
                        <p className="text-[11px] text-amber-800">
                          Tributos: {formatBRL(simResult.simulation.discounted.taxes)} · Lucro:{" "}
                          {formatBRL(simResult.simulation.discounted.profit)} · Margem:{" "}
                          {simResult.simulation.discounted.marginPercent}%
                        </p>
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
