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
  Search,
  ExternalLink,
  ShieldAlert,
  Download,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCompany } from "@/components/company/CompanyContext";
import { ClientSelectorInput, SelectedClientMeta } from "@/components/calculator/ClientSelectorInput";
import { PricingSemaphore } from "@/components/calculator/PricingSemaphore";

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

interface MarketEvidence {
  id: string;
  source_name: string;
  source_url?: string;
  city: string;
  uf: string;
  reference_date: string;
  scope_summary: string;
  total_price: number;
  price_nature: "anuncio" | "cotacao" | "estimado" | "homologado" | "contratado" | "locacao";
  comparability: "alta" | "media" | "baixa";
  exclude_from_stats: boolean;
}

const PILOT_EVIDENCES: MarketEvidence[] = [
  {
    id: "ev1",
    source_name: "SEPLAG/CE (Edital)",
    source_url: "https://www.todaslicitacoes.com.br/licitacao/servicos-de-empresa-especializada-em-seguranca-e-saude-no-fortaleza-ce-07954480000179-2026-23689",
    city: "Fortaleza",
    uf: "CE",
    reference_date: "09/2026",
    scope_summary: "PGR, LTCAT, AEP, ruído (pacote)",
    total_price: 11542.19,
    price_nature: "estimado",
    comparability: "media",
    exclude_from_stats: false,
  },
  {
    id: "ev2",
    source_name: "SEPLAG/Prollabor (Contrato 048/2026)",
    source_url: "https://pt.scribd.com/document/1093900014/do20261027p02",
    city: "Fortaleza",
    uf: "CE",
    reference_date: "10/2026",
    scope_summary: "Mesmo pacote; contrato assinado",
    total_price: 6241.5,
    price_nature: "contratado",
    comparability: "media",
    exclude_from_stats: false,
  },
  {
    id: "ev3",
    source_name: "Risk Management (Locação)",
    source_url: "https://rmsst.com.br/locacao-de-equipamentos-em-fortaleza/",
    city: "Fortaleza",
    uf: "CE",
    reference_date: "12/2026",
    scope_summary: "Dosímetro / termômetro de globo (R$ 100/dia)",
    total_price: 200.0,
    price_nature: "locacao",
    comparability: "baixa",
    exclude_from_stats: true,
  },
  {
    id: "ev4",
    source_name: "SESC/RN (Tabela institucional)",
    source_url: "https://espacodigital.sescrn.com.br/clinica-integrada/doc/PORTARIA_CLINICA.pdf#page=5",
    city: "Natal",
    uf: "RN",
    reference_date: "2026",
    scope_summary: "Simulação 3 ruído + 2 calor",
    total_price: 1270.5,
    price_nature: "anuncio",
    comparability: "baixa",
    exclude_from_stats: false,
  },
  {
    id: "ev5",
    source_name: "CREF-SP (Edital)",
    source_url: "https://www.crefsp.gov.br/storage/app/arquivos/fc2bb0cde0bde6b452b238529be413c9.pdf#page=6",
    city: "São Paulo",
    uf: "SP",
    reference_date: "2024",
    scope_summary: "Simulação 3 ruído + 2 calor",
    total_price: 2279.99,
    price_nature: "estimado",
    comparability: "media",
    exclude_from_stats: false,
  },
  {
    id: "ev6",
    source_name: "Prefeitura de Gurupi/TO",
    source_url: "https://licitario.com.br/licitacao/to/gurupi-secretaria-municipal-de-educacao-000177/17527397000177-1-000030-2026",
    city: "Gurupi",
    uf: "TO",
    reference_date: "2026",
    scope_summary: "Simulação 3 ruído + 2 calor",
    total_price: 2460.0,
    price_nature: "estimado",
    comparability: "media",
    exclude_from_stats: false,
  },
  {
    id: "ev7",
    source_name: "Climec (Referência comercial)",
    source_url: "https://climec.com.br/blog/quanto-custa-laudo-de-insalubridade-e-periculosidade/",
    city: "Fora do CE",
    uf: "BR",
    reference_date: "11/2026",
    scope_summary: "Simulação 3 ruído + 2 calor",
    total_price: 5697.6,
    price_nature: "anuncio",
    comparability: "media",
    exclude_from_stats: false,
  },
];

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
  const { companies: globalCompanies, activeCompany, setActiveCompanyBySlug, refreshCompanies } = useCompany();

  // Empresas sincronizadas com o seletor global do topo
  const companies = globalCompanies;
  const selectedCompanyId = activeCompany.id;

  // Cliente & Dimensionamento
  const [customerName, setCustomerName] = useState("");
  const [selectedClientMeta, setSelectedClientMeta] = useState<SelectedClientMeta | null>(null);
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

  // Pesquisa de Mercado & Evidências (Seções 5 e 6)
  const [evidences, setEvidences] = useState<MarketEvidence[]>([]);
  const [showAddEvidence, setShowAddEvidence] = useState(false);
  const [newEvSource, setNewEvSource] = useState("");
  const [newEvUrl, setNewEvUrl] = useState("");
  const [newEvCity, setNewEvCity] = useState("");
  const [newEvUf, setNewEvUf] = useState("CE");
  const [newEvDate, setNewEvDate] = useState("12/2026");
  const [newEvScope, setNewEvScope] = useState("");
  const [newEvTotal, setNewEvTotal] = useState<string>("");
  const [newEvNature, setNewEvNature] = useState<MarketEvidence["price_nature"]>("cotacao");
  const [newEvComp, setNewEvComp] = useState<MarketEvidence["comparability"]>("media");

  // Sincroniza alíquota com a empresa ativa no topo do sistema
  useEffect(() => {
    setTaxRatePct(Math.round(Number(activeCompany.default_tax_rate || 0.28) * 10000) / 100);
    setVariableRatePct(Math.round(Number(activeCompany.default_variable_rate || 0) * 10000) / 100);
  }, [activeCompany]);

  // Pré-preenche dados do cliente vindos do Vellia CRM via URL query params
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const crmName = params.get("customerName");
    const crmCnpj = params.get("cnpj");
    const crmCity = params.get("city");
    const crmUf = params.get("uf");
    if (crmName) {
      setCustomerName(crmName);
      if (crmCnpj) setCustomerCnpj(crmCnpj);
      if (crmCity) setUnitCity(crmCity);
      if (crmUf) setUnitUf(crmUf.toUpperCase().slice(0, 2));
      setFeedback({
        type: "ok",
        text: `Dados de "${crmName}" carregados automaticamente do Vellia CRM!`,
      });
    }
  }, []);

  const selectedCompany = activeCompany;

  const handleSelectCompany = (company: Company) => {
    setActiveCompanyBySlug(company.slug);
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
    setEvidences(PILOT_EVIDENCES);
    setFeedback({ type: "ok", text: "Caso-piloto Bob’s Fortaleza (custos + 7 referências de mercado) carregado com sucesso!" });
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvSource.trim() || !newEvTotal) return;
    const isRental = newEvNature === "locacao";
    const ev: MarketEvidence = {
      id: String(Date.now()),
      source_name: newEvSource.trim(),
      source_url: newEvUrl.trim() || undefined,
      city: newEvCity.trim() || unitCity || "Local",
      uf: (newEvUf.trim() || unitUf || "BR").toUpperCase(),
      reference_date: newEvDate.trim() || new Date().toLocaleDateString("pt-BR"),
      scope_summary: newEvScope.trim() || `${noiseDosimetries} ruído + ${heatEvaluations} calor`,
      total_price: Number(newEvTotal) || 0,
      price_nature: newEvNature,
      comparability: isRental ? "baixa" : newEvComp,
      exclude_from_stats: isRental,
    };
    setEvidences((prev) => [ev, ...prev]);
    setNewEvSource("");
    setNewEvUrl("");
    setNewEvCity("");
    setNewEvScope("");
    setNewEvTotal("");
    setShowAddEvidence(false);
  };

  const removeEvidence = (id: string) => {
    setEvidences((prev) => prev.filter((e) => e.id !== id));
  };

  // Estatística condicionada (Seção 6: apenas amostra homogênea local da mesma UF com n >= 3, excluindo locação)
  const localEvidences = evidences.filter(
    (ev) => ev.uf.toUpperCase() === (unitUf || "").toUpperCase()
  );
  const externalEvidences = evidences.filter(
    (ev) => ev.uf.toUpperCase() !== (unitUf || "").toUpperCase()
  );
  const validLocalStatsSample = localEvidences.filter(
    (ev) => !ev.exclude_from_stats && ev.price_nature !== "locacao" && ev.total_price > 0
  );
  const localStats = (() => {
    const n = validLocalStatsSample.length;
    if (n < 3) return null;
    const vals = validLocalStatsSample.map((e) => e.total_price).sort((a, b) => a - b);
    const min = vals[0];
    const max = vals[n - 1];
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const median = n % 2 === 1 ? vals[Math.floor(n / 2)] : (vals[n / 2 - 1] + vals[n / 2]) / 2;
    const variance = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1);
    const stdDev = Math.sqrt(variance);
    const cv = mean > 0 ? (stdDev / mean) * 100 : 0;
    return { n, min, max, mean, median, stdDev, cv };
  })();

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

  const applyNoiseHeatPreset = (porte: "pequeno" | "medio" | "grande") => {
    if (porte === "pequeno") {
      setWorkersCount(12);
      setNoiseDosimetries(2);
      setHeatEvaluations(1);
      setFieldDays(1);
      setItems([
        { id: "nhp1", description: "Técnico de Segurança / Higiene", category: "CT", unit: "dia", quantity: 1, unit_value: 150 },
        { id: "nhp2", description: "Engenharia (análise e revisão)", category: "CT", unit: "hora", quantity: 2, unit_value: 100 },
        { id: "nhp3", description: "Equipamentos (Dosímetros / IBUTG)", category: "CT", unit: "campanha", quantity: 1, unit_value: 700 },
        { id: "nhp4", description: "Relatórios Técnicos", category: "CT", unit: "conjunto", quantity: 1, unit_value: 200 },
        { id: "nhp5", description: "Deslocamento Local", category: "CL", unit: "verba", quantity: 1, unit_value: 150 },
      ]);
    } else if (porte === "medio") {
      setWorkersCount(30);
      setNoiseDosimetries(4);
      setHeatEvaluations(2);
      setFieldDays(2);
      setItems(DEFAULT_ITEMS);
    } else {
      setWorkersCount(80);
      setNoiseDosimetries(8);
      setHeatEvaluations(4);
      setFieldDays(3);
      setItems([
        { id: "nhg1", description: "Técnico de Segurança / Higiene", category: "CT", unit: "dia", quantity: 4, unit_value: 150 },
        { id: "nhg2", description: "Engenharia (análise e revisão)", category: "CT", unit: "hora", quantity: 6, unit_value: 100 },
        { id: "nhg3", description: "Equipamentos (Campanha Ampliada)", category: "CT", unit: "campanha", quantity: 1, unit_value: 1800 },
        { id: "nhg4", description: "Relatórios Técnicos + ART", category: "CT", unit: "conjunto", quantity: 1, unit_value: 450 },
        { id: "nhg5", description: "Logística / Hospedagem / Alimentação", category: "CL", unit: "verba", quantity: 1, unit_value: 1200 },
      ]);
    }
    setManualPrice("");
    setDiscountValue(0);
    setFeedback({ type: "ok", text: `Pacote Ruído e Calor ${porte === "pequeno" ? "Pequeno" : porte === "medio" ? "Médio" : "Grande"} Porte aplicado!` });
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
      await refreshCompanies();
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

      // Persiste evidências de mercado vinculadas ao orçamento salvo
      if (saved?.id && evidences.length > 0) {
        await Promise.allSettled(
          evidences.map((ev) =>
            apiFetch(`/v1/noise-heat/budgets/${saved.id}/evidences`, {
              method: "POST",
              bodyData: {
                source_name: ev.source_name,
                source_url: ev.source_url,
                city: ev.city,
                uf: ev.uf,
                reference_date: ev.reference_date,
                scope_summary: ev.scope_summary,
                total_price: ev.total_price,
                price_nature: ev.price_nature,
                comparability: ev.comparability,
                exclude_from_stats: ev.exclude_from_stats,
              },
            })
          )
        );
      }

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

  const handleExportInternalCsv = () => {
    if (!simResult) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows: string[][] = [
      ["RELATÓRIO GERENCIAL INTERNO — ENGENHARIA DE CUSTOS (CONFIDENCIAL)"],
      ["Empresa Executora", selectedCompany?.name || ""],
      ["Cliente / Unidade", customerName || "Não informado"],
      ["CNPJ", customerCnpj || ""],
      ["Local", `${unitCity || ""}/${unitUf || ""}`],
      ["Escopo", `${noiseDosimetries} dosimetrias ruído + ${heatEvaluations} calor IBUTG (${fieldDays} dia(s) campo)`],
      ["Mobilização", mobilizationMode],
      [],
      ["MEMÓRIA DE CUSTOS"],
      ["Descrição", "Categoria", "Unidade", "Quantidade", "Valor Unitário (R$)", "Subtotal (R$)"],
      ...items.map((it) => [
        it.description,
        it.category,
        it.unit,
        String(it.quantity),
        it.unit_value.toFixed(2),
        ((Number(it.quantity) || 0) * (Number(it.unit_value) || 0)).toFixed(2),
      ]),
      ["Total CT", "", "", "", "", simResult.costs.CT.toFixed(2)],
      ["Total CL", "", "", "", "", simResult.costs.CL.toFixed(2)],
      ["Total CI", "", "", "", "", simResult.costs.CI.toFixed(2)],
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
        `Markup Técnico (${markupPct}% sobre CT)`,
        simResult.simulation.markupTechnical.pv.toFixed(2),
        simResult.simulation.markupTechnical.taxes.toFixed(2),
        simResult.simulation.markupTechnical.profit.toFixed(2),
        String(simResult.simulation.markupTechnical.marginPercent ?? 0),
      ],
      [
        `Markup Geral (${markupPct}% sobre C)`,
        simResult.simulation.markupTotal.pv.toFixed(2),
        simResult.simulation.markupTotal.taxes.toFixed(2),
        simResult.simulation.markupTotal.profit.toFixed(2),
        String(simResult.simulation.markupTotal.marginPercent ?? 0),
      ],
      ...(simResult.simulation.manual
        ? [[
            "Preço Manual",
            simResult.simulation.manual.pv.toFixed(2),
            simResult.simulation.manual.taxes.toFixed(2),
            simResult.simulation.manual.profit.toFixed(2),
            String(simResult.simulation.manual.marginPercent ?? 0),
          ]]
        : []),
      ...(simResult.simulation.discounted
        ? [[
            `Após Desconto (R$ ${discountValue})`,
            simResult.simulation.discounted.pv.toFixed(2),
            simResult.simulation.discounted.taxes.toFixed(2),
            simResult.simulation.discounted.profit.toFixed(2),
            String(simResult.simulation.discounted.marginPercent ?? 0),
          ]]
        : []),
      [],
      ["PESQUISA DE MERCADO REGIONAL"],
      ["Fonte", "Local", "Data", "Escopo", "Total (R$)", "Natureza", "Comparabilidade", "Link"],
      ...evidences.map((ev) => [
        ev.source_name,
        `${ev.city}/${ev.uf}`,
        ev.reference_date,
        ev.scope_summary,
        ev.total_price.toFixed(2),
        ev.price_nature,
        ev.comparability,
        ev.source_url || "",
      ]),
    ];

    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-interno-${(customerName || "orcamento").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
          clientPhone: selectedClientMeta?.phone || "",
          clientEmail: selectedClientMeta?.email || "",
          clientContact: selectedClientMeta?.contact_person || "",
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
            onClick={handleExportInternalCsv}
            disabled={!simResult}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-all disabled:opacity-50 cursor-pointer"
            title="Exportar relatório gerencial interno (custos, margem e pesquisa de mercado) em CSV"
          >
            <Download size={14} />
            Relatório Interno (CSV)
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
                1. Cliente, Unidade e Dimensionamento Técnico
              </h2>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Pacote:</span>
                {(["pequeno", "medio", "grande"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyNoiseHeatPreset(p)}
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
                  placeholder="Ex: MFT – Bob’s Aeroporto"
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
      {/* Bloco 5: Pesquisa de Mercado Regional & Evidências (Seções 5 e 6) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
              <Search size={16} className="text-[#d4a373]" />
              5. Pesquisa de Mercado Regional & Evidências ({evidences.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Referências locais ({unitUf || "UF"}) separadas de referências externas. Locação não entra na estatística de preço de serviço.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddEvidence((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 cursor-pointer"
          >
            <Plus size={14} />
            Registrar Evidência
          </button>
        </div>

        {/* Alerta de amostra local (Regra T10) */}
        {localStats ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
            <div>
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Amostra Local ({unitUf})</p>
              <p className="text-sm font-black text-emerald-950">n = {localStats.n}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Mínimo</p>
              <p className="text-sm font-black text-emerald-950">{formatBRL(localStats.min)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Média Local</p>
              <p className="text-sm font-black text-emerald-950">{formatBRL(localStats.mean)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Mediana</p>
              <p className="text-sm font-black text-emerald-950">{formatBRL(localStats.median)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Máximo (CV {localStats.cv.toFixed(1)}%)</p>
              <p className="text-sm font-black text-emerald-950">{formatBRL(localStats.max)}</p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <ShieldAlert size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-bold">
                Pesquisa local incompleta ({validLocalStatsSample.length}/3 referências válidas em {unitUf || "UF"})
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Não é calculada média estadual com amostra menor que 3 ou misturando outras UFs. Registre pelo menos 3 evidências locais comparáveis ou aprove como exceção.
              </p>
            </div>
          </div>
        )}

        {/* Formulário inline para nova evidência */}
        {showAddEvidence && (
          <form
            onSubmit={handleAddEvidence}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <input
              type="text"
              required
              value={newEvSource}
              onChange={(e) => setNewEvSource(e.target.value)}
              placeholder="Fonte / Fornecedor *"
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            />
            <input
              type="url"
              value={newEvUrl}
              onChange={(e) => setNewEvUrl(e.target.value)}
              placeholder="URL da fonte (opcional)"
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newEvCity}
                onChange={(e) => setNewEvCity(e.target.value)}
                placeholder="Município"
                className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              />
              <input
                type="text"
                maxLength={2}
                value={newEvUf}
                onChange={(e) => setNewEvUf(e.target.value.toUpperCase())}
                placeholder="UF"
                className="px-2 py-2 rounded-lg border border-slate-200 text-xs bg-white uppercase"
              />
            </div>
            <input
              type="text"
              value={newEvScope}
              onChange={(e) => setNewEvScope(e.target.value)}
              placeholder="Escopo e quantidade"
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            />
            <input
              type="number"
              required
              min={0}
              step="0.01"
              value={newEvTotal}
              onChange={(e) => setNewEvTotal(e.target.value)}
              placeholder="Valor total (R$) *"
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-bold"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newEvNature}
                onChange={(e) => setNewEvNature(e.target.value as MarketEvidence["price_nature"])}
                className="px-2 py-2 rounded-lg border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="cotacao">Cotação</option>
                <option value="contratado">Contratado</option>
                <option value="homologado">Homologado</option>
                <option value="estimado">Estimado</option>
                <option value="anuncio">Anúncio</option>
                <option value="locacao">Locação (custo)</option>
              </select>
              <select
                value={newEvComp}
                onChange={(e) => setNewEvComp(e.target.value as MarketEvidence["comparability"])}
                className="px-2 py-2 rounded-lg border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="alta">Comp. Alta</option>
                <option value="media">Comp. Média</option>
                <option value="baixa">Comp. Baixa</option>
              </select>
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddEvidence(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
              >
                Adicionar à Tabela
              </button>
            </div>
          </form>
        )}

        {/* Tabela Final de Mercado (Locais primeiro, depois Externas) */}
        {evidences.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            Nenhuma evidência registrada ainda. Clique em <strong>Registrar Evidência</strong> ou em <strong>Carregar Piloto</strong> para ver a amostra histórica.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] text-slate-400 uppercase">
                  <th className="py-2 text-left">Fonte</th>
                  <th className="py-2 text-left">Local</th>
                  <th className="py-2 text-left">Data</th>
                  <th className="py-2 text-left">Escopo</th>
                  <th className="py-2 text-right">Total (R$)</th>
                  <th className="py-2 text-left pl-3">Natureza / Comp.</th>
                  <th className="py-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...localEvidences, ...externalEvidences].map((ev) => {
                  const isLocal = ev.uf.toUpperCase() === (unitUf || "").toUpperCase();
                  return (
                    <tr key={ev.id} className={ev.exclude_from_stats ? "opacity-65 bg-slate-50/60" : ""}>
                      <td className="py-2.5 pr-2 font-bold text-[#0a192f]">
                        {ev.source_url ? (
                          <a
                            href={ev.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:underline text-[#0a192f]"
                          >
                            {ev.source_name}
                            <ExternalLink size={11} className="text-slate-400" />
                          </a>
                        ) : (
                          ev.source_name
                        )}
                      </td>
                      <td className="py-2.5 pr-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isLocal
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {ev.city}/{ev.uf}
                        </span>
                      </td>
                      <td className="py-2.5 pr-2 text-slate-500">{ev.reference_date}</td>
                      <td className="py-2.5 pr-2 text-slate-600 max-w-[220px] truncate">{ev.scope_summary}</td>
                      <td className="py-2.5 text-right font-extrabold text-[#0a192f]">
                        {formatBRL(ev.total_price)}
                      </td>
                      <td className="py-2.5 pl-3">
                        <span className="capitalize font-semibold text-slate-600">{ev.price_nature}</span>
                        {" · "}
                        <span className="capitalize text-slate-500">{ev.comparability}</span>
                        {ev.price_nature === "locacao" && (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-700">(fora da média)</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeEvidence(ev.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remover evidência"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
