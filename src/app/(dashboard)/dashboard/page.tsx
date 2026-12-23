"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Users, CheckCircle, Clock, ArrowUpRight, Plus, AlertCircle, Sun, Edit3, MessageCircle, Eye } from "lucide-react";
import LinkNext from "next/link";
import { apiFetch } from "@/lib/api";
import { documentTemplates } from "@/app/(dashboard)/documents/templates";
import { WhatsAppSendModal } from "@/components/documents/WhatsAppSendModal";
import { useCompany } from "@/components/company/CompanyContext";

const statusColors: Record<string, string> = {
  "Aprovada": "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Em Análise": "bg-amber-50 text-amber-700 border border-amber-200",
  "Enviada": "bg-blue-50 text-blue-700 border border-blue-200",
  "Rascunho": "bg-slate-100 text-slate-600 border border-slate-200",
};

export default function DashboardPage() {
  const { activeCompany } = useCompany();
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [calculations, setCalculations] = useState<any[]>([]);
  const [clientsCount, setClientsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isApproving, setIsApproving] = useState<Record<string, boolean>>({});
  const [followUpDoc, setFollowUpDoc] = useState<any | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      setIsAdmin(storedRole === "admin");
    }

    async function loadStats() {
      setIsLoading(true);
      setError("");
      try {
        const [docsData, contactsData, calcsData] = await Promise.all([
          apiFetch<any[]>("/v1/documents"),
          apiFetch<any[]>("/v1/contacts"),
          apiFetch<any[]>("/v1/budget-calculations"),
        ]);
        
        const mappedDocs = docsData.map(item => {
          try {
            const parsed = JSON.parse(item.content);
            return {
              ...parsed,
              id: String(item.id),
              public_token: item.public_token,
              views_count: Number(item.views_count || 0),
              last_viewed_at: item.last_viewed_at || null,
              created_at: item.created_at || null,
              created_by: item.client_id
            };
          } catch (e) {
            return {
              id: String(item.id),
              public_token: item.public_token,
              views_count: Number(item.views_count || 0),
              last_viewed_at: item.last_viewed_at || null,
              created_at: item.created_at || null,
              title: item.title,
              client: "Desconhecido",
              type: "Orçamento",
              service: "ETE",
              value: "R$ 0,00",
              date: new Date(item.created_at || Date.now()).toLocaleDateString("pt-BR"),
              status: "Rascunho",
              created_by: item.client_id
            };
          }
        });
        
        setDocuments(mappedDocs);
        setClientsCount(contactsData.length);
        setCalculations(calcsData);
      } catch (err: any) {
        setError("Erro ao carregar métricas do painel.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadStats();
  }, []);

  const handleApproveDoc = async (doc: any) => {
    setIsApproving(prev => ({ ...prev, [`doc-${doc.id}`]: true }));
    try {
      const updatedDoc = {
        ...doc,
        status: "Aprovada",
      };
      
      await apiFetch(`/v1/documents/${doc.id}`, {
        method: "PUT",
        bodyData: {
          content: JSON.stringify(updatedDoc),
          title: doc.title,
        },
      });

      setDocuments(prev => prev.map(d => d.id === doc.id ? updatedDoc : d));
    } catch (err) {
      alert("Erro ao aprovar documento.");
      console.error(err);
    } finally {
      setIsApproving(prev => ({ ...prev, [`doc-${doc.id}`]: false }));
    }
  };

  const handleApproveCalculation = async (calc: any) => {
    setIsApproving(prev => ({ ...prev, [`calc-${calc.id}`]: true }));
    try {
      // 1. Fetch detailed calculation data
      const detailedCalc = await apiFetch(`/v1/budget-calculations/${calc.id}`);
      let solarDetail = detailedCalc.solarDetail;
      if (typeof solarDetail === "string") {
        try {
          solarDetail = JSON.parse(solarDetail);
        } catch (e) {}
      }
      detailedCalc.solarDetail = solarDetail || {};

      // 2. Update status of calculation in database to Aprovado
      await apiFetch(`/v1/budget-calculations/${calc.id}`, {
        method: "PUT",
        bodyData: { status: "Aprovado" }
      });

      // 3. Fetch contacts
      let contacts: any[] = [];
      try {
        contacts = await apiFetch<any[]>("/v1/contacts");
      } catch (e) {
        console.error("Erro ao carregar contatos:", e);
      }

      // 4. Extract client name from title
      let clientName = "";
      if (detailedCalc.title && detailedCalc.title.includes(" - ")) {
        clientName = detailedCalc.title.split(" - ").slice(1).join(" - ").trim();
      } else if (detailedCalc.title) {
        clientName = detailedCalc.title.replace("Orçamento Solar", "").replace("Orçamento", "").replace("-", "").trim();
      }
      if (!clientName) clientName = "Cliente";

      // 5. Find matching contact
      const contact = contacts.find((c: any) => c.name.toLowerCase() === clientName.toLowerCase()) || 
                      contacts.find((c: any) => c.name.toLowerCase().includes(clientName.toLowerCase())) || 
                      contacts.find((c: any) => clientName.toLowerCase().includes(c.name.toLowerCase()));

      // 6. Calculate marked up pricing for items
      const template = documentTemplates["Energia Solar"];
      const internalCost = detailedCalc.internal_cost || detailedCalc.items?.reduce((acc: number, item: any) => acc + (item.total_price || 0), 0) || 1;
      const finalPrice = detailedCalc.final_price || internalCost;
      const markupFactor = finalPrice / internalCost;

      const itemsCount = detailedCalc.items?.length || 0;
      let runningTotalSum = 0;

      const docItems = (detailedCalc.items || []).map((item: any, idx: number) => {
        const isLast = idx === itemsCount - 1;
        const originalUnit = item.unit_price || 0;
        const qty = item.quantity || 0;
        
        if (isLast) {
          const expectedTotalForThis = finalPrice - runningTotalSum;
          const unitValue = qty > 0 ? Math.round((expectedTotalForThis / qty) * 100) / 100 : 0;
          const finalItemTotal = qty > 0 ? Number((unitValue * qty).toFixed(2)) : 0;
          return {
            description: item.item_name,
            quantity: qty,
            unit: item.unit || "Un.",
            unitValue: unitValue,
            total: finalItemTotal
          };
        } else {
          const unitValue = Math.round(originalUnit * markupFactor * 100) / 100;
          const total = Number((unitValue * qty).toFixed(2));
          runningTotalSum += total;
          return {
            description: item.item_name,
            quantity: qty,
            unit: item.unit || "Un.",
            unitValue: unitValue,
            total: total
          };
        }
      });

      const finalSum = docItems.reduce((acc: number, item: any) => acc + item.total, 0);
      const diff = finalPrice - finalSum;
      if (Math.abs(diff) > 0.001 && docItems.length > 0) {
        const lastItem = docItems[docItems.length - 1];
        lastItem.total = Number((lastItem.total + diff).toFixed(2));
        if (lastItem.quantity > 0) {
          lastItem.unitValue = Number((lastItem.total / lastItem.quantity).toFixed(2));
        }
      }

      // 7. Format templates dynamically
      const solar = detailedCalc.solarDetail || {};
      const systemSize = solar.real_system_kwp || solar.desired_system_kwp || 0;
      const moduleCount = solar.module_count || 0;
      const moduleWp = solar.module_wp || 0;
      const moduleBrand = solar.module_brand || "Veeluen";
      const moduleModel = solar.module_model || "";
      const inverterCount = solar.inverter_quantity || 0;
      const inverterKw = solar.inverter_kw || 0;
      const inverterBrand = solar.inverter_brand || "Veeluen";
      const inverterModel = solar.inverter_model || "";
      const estimatedGeneration = (solar.estimated_monthly_generation_kwh || 0).toFixed(0);
      const monthlyConsumption = solar.monthly_consumption_kwh || 0;
      const structureType = solar.structure_type || "Telhado";

      const dynamicPresentation = `A presente proposta tem como objetivo apresentar uma solução fotovoltaica dimensionada para reduzir os custos de energia elétrica do cliente, utilizando geração solar conectada à rede da concessionária. O sistema proposto possui potência total de **${systemSize} kWp**, com estimativa de geração mensal de **${estimatedGeneration} kWh/mês** para atender um consumo de **${monthlyConsumption} kWh/mês**.`;

      const dynamicTechnicalScope = `Fornecimento e instalação de **${moduleCount} módulos fotovoltaicos** de **${moduleWp}Wp** (${moduleBrand} ${moduleModel}) e **${inverterCount} inversor(es)** de **${inverterKw}kW** (${inverterBrand} ${inverterModel}), além de estruturas de fixação completas para telhado ${structureType}, cabeamento, conectores e acessórios elétricos. Elaboração do projeto elétrico, memorial descritivo, diagrama unifilar e homologação completa junto à concessionária de energia local.`;

      const proposalTitle = `Proposta Solar - ${clientName}`;

      const newDoc = {
        id: "",
        title: proposalTitle,
        client: clientName,
        type: "Orçamento",
        service: "Energia Solar",
        value: finalPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
        date: new Date().toLocaleDateString("pt-BR"),
        status: "Rascunho",
        details: {
          title: proposalTitle,
          type: "Orçamento",
          service: "Energia Solar",
          clientId: contact ? String(contact.id) : "",
          clientName: clientName,
          clientContact: contact ? (contact.contact_person || "") : "",
          clientEmail: contact ? (contact.email || "") : "",
          clientPhone: contact ? (contact.phone || contact.contact_id || "") : "",
          clientAddress: "",
          clientCnpj: "",
          objective: dynamicPresentation,
          scope: dynamicTechnicalScope,
          activities: template ? [...template.activities] : [],
          deadline: "30 dias",
          validity: "10 dias",
          paymentTerms: template ? template.commercialRecommendations : "",
          observations: template ? template.observations : "",
          status: "Rascunho",
          items: docItems
        }
      };

      // 8. Create proposal document
      const createdDoc = await apiFetch("/v1/documents", {
        method: "POST",
        bodyData: {
          title: proposalTitle,
          content: JSON.stringify(newDoc),
          status: "Rascunho",
          client_id: detailedCalc.client_id
        }
      });

      // Update local storage fallback as well for consistency
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('documents') : null;
        const docs = stored ? JSON.parse(stored) : [];
        docs.push({
          ...newDoc,
          id: String(createdDoc.id || Date.now())
        });
        if (typeof window !== 'undefined') {
          localStorage.setItem('documents', JSON.stringify(docs));
        }
      } catch (err) {
        console.error("Erro ao atualizar localStorage:", err);
      }

      alert("Proposta aprovada e gerada com sucesso!");

      // Update calculations list state so the approved item is removed from queue
      setCalculations(prev => prev.filter(c => c.id !== calc.id));
      
      // Update documents list state to include the newly generated proposal
      const docToAdd = {
        ...newDoc,
        id: String(createdDoc.id)
      };
      setDocuments(prev => [...prev, docToAdd]);
    } catch (err: any) {
      alert("Erro ao aprovar cálculo: " + err.message);
      console.error(err);
    } finally {
      setIsApproving(prev => ({ ...prev, [`calc-${calc.id}`]: false }));
    }
  };

  const companyDocuments = showAllCompanies
    ? documents
    : documents.filter(
        (d) =>
          (d.company || d.details?.company || "Veeluen Solutions").toLowerCase() ===
          activeCompany.name.toLowerCase()
      );

  const totalCalcs = calculations.length;
  const approvedCalcs = calculations.filter(c => c.status === "Aprovado").length;
  const pendingCalcs = calculations.filter(c => c.status === "Finalizado").length;

  const totalDocs = companyDocuments.length;
  const approvedDocs = companyDocuments.filter(d => d.status === "Aprovada" || d.status === "Aprovado").length;
  const pendingDocs = companyDocuments.filter(d => d.status === "Em Análise" || d.status === "Enviada" || d.status === "Rascunho").length;

  const displayedTotal = isAdmin ? totalDocs : (totalCalcs + totalDocs);
  const displayedApproved = isAdmin ? approvedDocs : (approvedCalcs + approvedDocs);
  const displayedPending = isAdmin ? pendingDocs : pendingCalcs;
  const displayedConversion = displayedTotal > 0 ? Math.round((displayedApproved / displayedTotal) * 100) : 0;

  const metrics = [
    { title: "Propostas Geradas", value: String(displayedTotal), icon: FileText, trend: `${displayedTotal} totais` },
    { title: "Clientes Ativos", value: String(clientsCount), icon: Users, trend: `${clientsCount} cadastrados` },
    { title: "Propostas Aprovadas", value: String(displayedApproved), icon: CheckCircle, trend: `${displayedConversion}% de conversão` },
    { 
      title: isAdmin ? "Aguardando Resposta" : "Aguardando Aprovação", 
      value: String(displayedPending), 
      icon: Clock, 
      trend: `${displayedPending} em andamento` 
    },
  ];

  // Combined Approval queue: calculations that are "Finalizado" + documents that are NOT approved yet
  const approvalQueue = [
    ...calculations.filter(c => c.status === "Finalizado").map(c => ({
      id: `calc-${c.id}`,
      dbId: c.id,
      title: c.title,
      client: c.title.split(" - ").slice(1).join(" - ").trim() || "Cliente",
      type: "Dimensionamento",
      value: c.final_price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      isCalculation: true,
      created_by: c.client_id,
      data: c
    })),
    ...companyDocuments.filter(d => d.status !== "Aprovada" && d.status !== "Aprovado").map(d => ({
      id: `doc-${d.id}`,
      dbId: d.id,
      title: d.title,
      client: d.client,
      type: d.type || "Orçamento",
      value: d.value,
      isCalculation: false,
      created_by: d.created_by,
      data: d
    }))
  ];

  // Merge calculations and documents for display in recent list
  const combinedRecent = [
    ...calculations.map(c => ({
      id: `calc-${c.id}`,
      dbId: c.id,
      title: c.title,
      client: c.title.split(" - ").slice(1).join(" - ").trim() || "Cliente",
      type: "Dimensionamento",
      value: c.final_price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      date: new Date(c.created_at).toLocaleDateString("pt-BR"),
      status: c.status === "Finalizado" ? "Acompanhando Aprovação" : c.status,
      isCalculation: true
    })),
    ...documents.map(d => ({
      id: `doc-${d.id}`,
      dbId: d.id,
      title: d.title,
      client: d.client,
      type: d.type || "Orçamento",
      value: d.value,
      date: d.date || new Date().toLocaleDateString("pt-BR"),
      status: d.status,
      isCalculation: false
    }))
  ];

  // Most recent 5 items
  const recentItems = combinedRecent.reverse().slice(0, 5);

  // Funil Comercial & Comparativo Multiempresa
  const parseCurrencyVal = (val: any): number => {
    if (typeof val === "number") return val;
    if (!val) return 0;
    const clean = String(val).replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
    return Number(clean) || 0;
  };

  const funnelCreated = companyDocuments.length;
  const funnelSent = companyDocuments.filter(
    (d) => d.status === "Enviada" || d.status === "Em Análise" || d.status === "Aprovada" || d.status === "Aceito"
  ).length;
  const funnelViewed = companyDocuments.filter((d) => Number(d.views_count || 0) > 0).length;
  const funnelApproved = companyDocuments.filter(
    (d) => d.status === "Aprovada" || d.status === "Aprovado" || d.status === "Aceito"
  ).length;
  const funnelBase = Math.max(1, funnelCreated);

  const veeluenDocs = documents.filter(
    (d) => !(d.company || d.details?.company || "").toLowerCase().includes("excel")
  );
  const excelenciaDocs = documents.filter((d) =>
    (d.company || d.details?.company || "").toLowerCase().includes("excel")
  );
  const veeluenTotal = veeluenDocs.reduce((acc, d) => acc + parseCurrencyVal(d.value), 0);
  const excelenciaTotal = excelenciaDocs.reduce((acc, d) => acc + parseCurrencyVal(d.value), 0);
  const grandTotal = Math.max(1, veeluenTotal + excelenciaTotal);
  const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Dashboard</h1>
          <p className="text-slate-500 mt-1 font-medium">
            Visão geral de propostas e relatórios — <strong>{showAllCompanies ? "Todas as empresas" : activeCompany.name}</strong>.
          </p>
        </div>
        <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setShowAllCompanies(false)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              !showAllCompanies ? "bg-[#0a192f] text-[#d4a373]" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {activeCompany.name}
          </button>
          <button
            type="button"
            onClick={() => setShowAllCompanies(true)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              showAllCompanies ? "bg-[#0a192f] text-[#d4a373]" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Todas ({documents.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-bold text-sm">Carregando estatísticas...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {metrics.map((metric, i) => (
              <Card key={i} className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-bold text-slate-500">{metric.title}</CardTitle>
                  <div className="p-2 bg-[#fdfbf7] rounded-lg border border-[#b07d3b]/10">
                    <metric.icon className="h-5 w-5 text-[#b07d3b]" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-[#0a192f]">{metric.value}</div>
                  <p className="text-xs font-bold text-[#b07d3b] mt-2 bg-[#fdfbf7] inline-block px-2 py-0.5 rounded-md border border-[#b07d3b]/10">
                    {metric.trend}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Funil Comercial & Comparativo Multiempresa */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-base font-bold text-[#0a192f]">
                  Funil Comercial ({showAllCompanies ? "Todas" : activeCompany.name})
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5 space-y-3.5">
                {[
                  { label: "Propostas Criadas", count: funnelCreated, color: "bg-[#0a192f]" },
                  { label: "Enviadas / Em Análise", count: funnelSent, color: "bg-blue-600" },
                  { label: "Visualizadas pelo Cliente", count: funnelViewed, color: "bg-amber-500" },
                  { label: "Aprovadas / Aceitas", count: funnelApproved, color: "bg-emerald-600" },
                ].map((step) => {
                  const pct = funnelCreated > 0 ? Math.round((step.count / funnelBase) * 100) : 0;
                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-600">{step.label}</span>
                        <span className="text-[#0a192f]">
                          {step.count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${step.color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-base font-bold text-[#0a192f]">
                  Volume de Propostas por Empresa
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5 space-y-5">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-extrabold text-[#0a192f]">
                      Veeluen Solutions ({veeluenDocs.length} propostas)
                    </span>
                    <span className="text-sm font-black text-[#0a192f]">{fmtBRL(veeluenTotal)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0a192f] transition-all duration-500"
                      style={{ width: `${veeluenTotal > 0 ? Math.max(6, Math.round((veeluenTotal / grandTotal) * 100)) : 0}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-extrabold text-[#0f3d2e]">
                      Excelência Ambiental ({excelenciaDocs.length} propostas)
                    </span>
                    <span className="text-sm font-black text-[#0f3d2e]">{fmtBRL(excelenciaTotal)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${excelenciaTotal > 0 ? Math.max(6, Math.round((excelenciaTotal / grandTotal) * 100)) : 0}%` }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-400 uppercase tracking-wider">Volume Total Consolidado</span>
                  <span className="text-base font-black text-[#0a192f]">{fmtBRL(veeluenTotal + excelenciaTotal)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="col-span-2 space-y-6">
              
              {/* Approval Queue (Admins only) */}
              {isAdmin && (
                <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white flex flex-col">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <CardTitle className="text-lg font-bold text-[#0a192f] flex items-center justify-between">
                      <span>Fila de Aprovação</span>
                      <span className="text-xs font-black bg-[#0a192f] text-[#d4a373] px-2.5 py-1 rounded-full uppercase tracking-wider">
                        {approvalQueue.length} pendentes
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    {approvalQueue.length === 0 ? (
                      <div className="text-sm font-medium text-slate-400 text-center py-10 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                        <CheckCircle className="mx-auto h-8 w-8 text-emerald-500/80 mb-2" />
                        Excelente! Todas as propostas e relatórios foram aprovados.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto pr-1">
                        {approvalQueue.map((item) => (
                          <div key={item.id} className="py-3.5 flex items-center justify-between hover:bg-slate-50/40 px-2 rounded-xl transition-all">
                            <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                              {item.isCalculation ? (
                                <div className="h-9 w-9 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-600 flex items-center justify-center shrink-0">
                                  <Sun size={16} />
                                </div>
                              ) : (
                                <div className="h-9 w-9 rounded-lg bg-[#fdfbf7] border border-[#dfba73]/25 text-[#b07d3b] flex items-center justify-center shrink-0">
                                  <FileText size={16} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-[#0a192f] text-sm truncate">{item.title}</p>
                                <p className="text-xs text-slate-400 font-semibold">
                                  {item.client} · {item.type} · {item.value}
                                  {item.created_by && (
                                    <span className="text-[#b07d3b] font-bold">
                                      {" · Por: " + (item.created_by.split('@')[0].charAt(0).toUpperCase() + item.created_by.split('@')[0].slice(1))}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => item.isCalculation ? handleApproveCalculation(item.data) : handleApproveDoc(item.data)}
                                disabled={isApproving[item.id]}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-75"
                              >
                                {isApproving[item.id] ? (
                                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                  "Aprovar"
                                )}
                              </button>
                              {isAdmin && (
                                <LinkNext 
                                  href={item.isCalculation ? `/budget-calculator/solar/${item.dbId}?edit=true` : `/documents/${item.dbId}?edit=true`} 
                                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                                  title="Editar"
                                >
                                  <Edit3 size={16} />
                                </LinkNext>
                              )}
<LinkNext href={item.isCalculation ? `/budget-calculator/solar/${item.dbId}` : `/documents/${item.dbId}`} className="flex items-center gap-2 p-2 bg-[#0a192f] text-white rounded-lg hover:bg-[#13233e] transition-all" title="Visualizar Proposta">
  <ArrowUpRight size={16} />
  <span className="text-sm font-medium">Visualizar</span>
</LinkNext>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Recent Documents */}
              <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white flex flex-col">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle className="text-lg font-bold text-[#0a192f]">Documentos Recentes</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-start p-6">
                  {recentItems.length === 0 ? (
                    <div className="text-sm font-medium text-slate-400 text-center py-16 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      <FileText className="mx-auto h-8 w-8 text-slate-300 mb-3" />
                      Nenhum documento ou dimensionamento gerado ainda.
                      <br />
                      Comece criando sua primeira proposta!
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {recentItems.map((item) => (
                        <div key={item.id} className="py-4 flex items-center justify-between hover:bg-slate-50/40 px-2 rounded-xl transition-all">
                          <div className="flex items-center gap-3">
                            <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                              item.isCalculation 
                                ? "bg-amber-500/10 border border-amber-500/20 text-amber-600" 
                                : "bg-[#fdfbf7] border border-[#b07d3b]/20 text-[#b07d3b]"
                            }`}>
                              {item.isCalculation ? <Sun size={18} /> : <FileText size={18} />}
                            </div>
                            <div>
                              <p className="font-bold text-[#0a192f] text-sm">{item.title}</p>
                              <p className="text-xs text-slate-400 font-semibold">{item.client} · {item.date}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-black text-[#0a192f] text-sm">{item.value}</span>
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                              item.status === "Acompanhando Aprovação"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : item.status === "Aprovado" || item.status === "Aprovada"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : statusColors[item.status] || "bg-slate-100"
                            }`}>
                              {item.status}
                            </span>
                            {isAdmin && (
                              <LinkNext 
                                href={item.isCalculation ? `/budget-calculator/solar/${item.dbId}?edit=true` : `/documents/${item.dbId}?edit=true`} 
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                                title="Editar"
                              >
                                <Edit3 size={16} />
                              </LinkNext>
                            )}
                            <LinkNext href={item.isCalculation ? `/budget-calculator/solar/${item.dbId}` : `/documents/${item.dbId}`} className="flex items-center gap-2 p-2 bg-[#0a192f] text-white rounded-lg hover:bg-[#13233e] transition-all" title="Visualizar Proposta">
                              <ArrowUpRight size={16} />
                              <span className="text-sm font-medium">Visualizar</span>
                            </LinkNext>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

            </div>
            
            <div className="col-span-1 space-y-6">
              <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white h-fit">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle className="text-lg font-bold text-[#0a192f]">Ações Rápidas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                  <LinkNext href="/documents/new" className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10">
                    <FileText size={18} />
                    Nova Proposta
                  </LinkNext>
                  <LinkNext href="/clients/new" className="w-full flex items-center justify-center gap-2 py-3.5 bg-white text-[#0a192f] border-2 border-slate-200 font-bold rounded-xl hover:border-[#0a192f] hover:bg-slate-50 transition-all">
                    <Users size={18} />
                    Novo Cliente
                  </LinkNext>
                </CardContent>
              </Card>

              {/* Card de Follow-up de Propostas Abertas */}
              <Card className="border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl bg-white h-fit">
                <CardHeader className="border-b border-slate-100 pb-4 flex flex-row items-center justify-between">
                  <CardTitle className="text-base font-bold text-[#0a192f] flex items-center gap-2">
                    <Clock size={18} className="text-amber-500" />
                    Follow-up em Aberto
                  </CardTitle>
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    {companyDocuments.filter(d => d.status === "Enviada" || d.status === "Em Análise").length}
                  </span>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {companyDocuments.filter(d => d.status === "Enviada" || d.status === "Em Análise").length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4 font-medium">
                      Nenhuma proposta aguardando follow-up no momento.
                    </p>
                  ) : (
                    companyDocuments
                      .filter(d => d.status === "Enviada" || d.status === "Em Análise")
                      .slice(0, 5)
                      .map((doc) => {
                        const createdMs = doc.created_at ? new Date(doc.created_at).getTime() : Date.now();
                        const daysOpen = Math.max(0, Math.floor((Date.now() - createdMs) / (1000 * 60 * 60 * 24)));
                        return (
                          <div
                            key={doc.id}
                            className="p-3.5 rounded-xl border border-slate-100 bg-[#fdfbf7] space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#0a192f] truncate">
                                  {doc.title}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {doc.client} · {daysOpen === 0 ? "enviada hoje" : `há ${daysOpen} ${daysOpen === 1 ? "dia" : "dias"}`}
                                </p>
                              </div>
                              {doc.views_count > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">
                                  <Eye size={10} />
                                  {doc.views_count}
                                </span>
                              )}
                            </div>
                            <button
                              onClick={() => setFollowUpDoc(doc)}
                              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all cursor-pointer"
                            >
                              <MessageCircle size={13} />
                              Fazer Follow-up WhatsApp
                            </button>
                          </div>
                        );
                      })
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      <WhatsAppSendModal
        isOpen={!!followUpDoc}
        onClose={() => setFollowUpDoc(null)}
        documentData={followUpDoc}
      />
    </div>
  );
}
