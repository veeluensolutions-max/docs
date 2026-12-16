"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Sun, Calculator, Cpu, Settings, LineChart, ShieldAlert, Trash2, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { documentTemplates } from "@/app/(dashboard)/documents/templates";

const statusColors: Record<string, string> = {
  "Aprovado": "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Finalizado": "bg-blue-50 text-blue-700 border border-blue-200",
  "Aguardando Aprovação": "bg-blue-50 text-blue-700 border border-blue-200",
  "Acompanhando Aprovação": "bg-blue-50 text-blue-700 border border-blue-200",
  "Rascunho": "bg-amber-50 text-amber-700 border border-amber-200",
};

const getStatusLabel = (status: string) => {
  if (status === "Finalizado") return "Acompanhando Aprovação";
  return status;
};

const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function SolarCalculationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const shouldEdit = searchParams?.get("edit") === "true";

  const [calc, setCalc] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isApproving, setIsApproving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Edit Mode states
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editItems, setEditItems] = useState<any[]>([]);
  const [editSolar, setEditSolar] = useState<any>({});
  const [editMargin, setEditMargin] = useState(30);
  const [editFinalPrice, setEditFinalPrice] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      setIsAdmin(storedRole === "admin");
    }
  }, []);

  useEffect(() => {
    if (!id) return;
    async function loadCalculation() {
      setIsLoading(true);
      setError("");
      try {
        const data = await apiFetch(`/v1/budget-calculations/${id}`);
        // Extract solar details safely
        let solarDetail = data.solarDetail;
        if (typeof solarDetail === "string") {
          try {
            solarDetail = JSON.parse(solarDetail);
          } catch (e) {}
        }
        setCalc({
          ...data,
          solarDetail: solarDetail || {}
        });
      } catch (err: any) {
        setError("Erro ao carregar o dimensionamento do servidor.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadCalculation();
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Deseja realmente excluir este dimensionamento?")) return;
    try {
      await apiFetch(`/v1/budget-calculations/${id}`, { method: "DELETE" });
      alert("Dimensionamento excluído com sucesso!");
      router.push("/budget-calculator/solar");
    } catch (err: any) {
      alert("Erro ao excluir: " + err.message);
    }
  };

  const handleStartEdit = () => {
    setEditTitle(calc.title || "");
    setEditItems(calc.items ? calc.items.map((it: any) => ({ ...it })) : []);
    setEditSolar({ ...(calc.solarDetail || {}) });
    setEditMargin(calc.profit_margin_percent || 30);
    setEditFinalPrice(calc.final_price || 0);
    setIsEditing(true);
  };

  useEffect(() => {
    if (calc && shouldEdit && isAdmin && !isEditing) {
      handleStartEdit();
    }
  }, [calc, shouldEdit, isAdmin, isEditing]);

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    setIsSaving(true);
    try {
      const calculatedDirectCost = editItems.reduce((acc, it) => acc + (it.total_price || 0), 0);
      
      const payload = {
        title: editTitle,
        internal_cost: calculatedDirectCost,
        final_price: editFinalPrice,
        profit_margin_percent: editMargin,
        solarDetail: {
          ...editSolar,
          direct_cost: calculatedDirectCost,
          final_price: editFinalPrice
        },
        items: editItems
      };

      const updated = await apiFetch(`/v1/budget-calculations/${id}`, {
        method: "PUT",
        bodyData: payload
      });

      let solarDetail = updated.solarDetail;
      if (typeof solarDetail === "string") {
        try {
          solarDetail = JSON.parse(solarDetail);
        } catch (e) {}
      }
      setCalc({
        ...updated,
        solarDetail: solarDetail || {}
      });
      setIsEditing(false);
      alert("Cálculo atualizado com sucesso!");
    } catch (err: any) {
      alert("Erro ao salvar alterações: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const updateEditItem = (index: number, key: string, val: any) => {
    setEditItems(prev => {
      const updated = prev.map((it, idx) => {
        if (idx !== index) return it;
        const newIt = { ...it, [key]: val };
        const q = key === "quantity" ? Number(val) : Number(newIt.quantity || 0);
        const p = key === "unit_price" ? Number(val) : Number(newIt.unit_price || 0);
        newIt.total_price = q * p;
        return newIt;
      });
      const newDirectCost = updated.reduce((sum, it) => sum + (it.total_price || 0), 0);
      const newFinalPrice = newDirectCost / (1 - editMargin / 100);
      setEditFinalPrice(Number(newFinalPrice.toFixed(2)));
      return updated;
    });
  };

  const removeEditItem = (index: number) => {
    setEditItems(prev => {
      const updated = prev.filter((_, idx) => idx !== index);
      const newDirectCost = updated.reduce((sum, it) => sum + (it.total_price || 0), 0);
      const newFinalPrice = newDirectCost / (1 - editMargin / 100);
      setEditFinalPrice(Number(newFinalPrice.toFixed(2)));
      return updated;
    });
  };

  const addEditItem = () => {
    setEditItems(prev => [
      ...prev,
      { category: "Equipment", item_name: "Novo Item", description: "", quantity: 1, unit: "un", unit_price: 0, total_price: 0 }
    ]);
  };

  const handleApproveAndGenerate = async () => {
    if (isApproving) return;
    setIsApproving(true);
    try {
      // 1. Update calculation status to Aprovado
      await apiFetch(`/v1/budget-calculations/${id}`, {
        method: "PUT",
        bodyData: { status: "Aprovado" }
      });

      // 2. Fetch contacts to link proposal
      let contacts: any[] = [];
      try {
        contacts = await apiFetch<any[]>("/v1/contacts");
      } catch (e) {
        console.error("Erro ao carregar contatos para a proposta:", e);
      }

      // 3. Extract client name from title
      let clientName = "";
      if (calc.title && calc.title.includes(" - ")) {
        clientName = calc.title.split(" - ").slice(1).join(" - ").trim();
      } else if (calc.title) {
        clientName = calc.title.replace("Orçamento Solar", "").replace("Orçamento", "").replace("-", "").trim();
      }
      if (!clientName) clientName = "Cliente";

      // 4. Try to find contact matching the client name
      const contact = contacts.find((c: any) => c.name.toLowerCase() === clientName.toLowerCase()) || 
                      contacts.find((c: any) => c.name.toLowerCase().includes(clientName.toLowerCase())) || 
                      contacts.find((c: any) => clientName.toLowerCase().includes(c.name.toLowerCase()));

      // 5. Generate client items with proportional markup
      const template = documentTemplates["Energia Solar"];
      const internalCost = calc.internal_cost || calc.items?.reduce((acc: number, item: any) => acc + (item.total_price || 0), 0) || 1;
      const finalPrice = calc.final_price || internalCost;
      const markupFactor = finalPrice / internalCost;

      const itemsCount = calc.items?.length || 0;
      let runningTotalSum = 0;
      
      const docItems = (calc.items || []).map((item: any, idx: number) => {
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

      // Final check for rounding errors
      const finalSum = docItems.reduce((acc: number, item: any) => acc + item.total, 0);
      const diff = finalPrice - finalSum;
      if (Math.abs(diff) > 0.001 && docItems.length > 0) {
        const lastItem = docItems[docItems.length - 1];
        lastItem.total = Number((lastItem.total + diff).toFixed(2));
        if (lastItem.quantity > 0) {
          lastItem.unitValue = Number((lastItem.total / lastItem.quantity).toFixed(2));
        }
      }

      // 6. Format dynamic text templates with solar sizing details
      const solar = calc.solarDetail || {};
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

      // 7. Create proposal document
      const createdDoc = await apiFetch("/v1/documents", {
        method: "POST",
        bodyData: {
          title: proposalTitle,
          content: JSON.stringify(newDoc),
          status: "Rascunho",
          client_id: calc.client_id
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
      
      // Update UI state
      setCalc((prev: any) => prev ? { ...prev, status: "Aprovado" } : prev);
      
      // Redirect directly to the PDF preview page (with 1-click WhatsApp send ready)
      router.push(`/documents/${createdDoc.id}/preview`);
    } catch (err: any) {
      alert("Erro ao aprovar e gerar proposta: " + err.message);
    } finally {
      setIsApproving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm">Carregando detalhes do dimensionamento...</p>
      </div>
    );
  }

  if (error || !calc) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-8">
        <div className="flex items-center gap-4">
          <Link href="/budget-calculator/solar" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-xl font-bold text-[#0a192f]">Voltar</h1>
        </div>
        <div className="p-6 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-3">
          <ShieldAlert size={20} className="shrink-0" />
          <span className="font-semibold">{error || "Dimensionamento não encontrado."}</span>
        </div>
      </div>
    );
  }

  const solar = isEditing ? editSolar : (calc.solarDetail || {});
  const items = isEditing ? editItems : (calc.items || []);

  return (
    <div className="flex-1 bg-[#fdfbf7] p-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 flex-1">
            <Link href="/budget-calculator/solar" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all mt-1">
              <ArrowLeft size={20} />
            </Link>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xs font-black text-slate-400 uppercase tracking-widest">CALC-{String(calc.id).padStart(3, "0")}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusColors[getStatusLabel(calc.status)] || "bg-slate-100"}`}>
                  {getStatusLabel(calc.status)}
                </span>
              </div>
              
              {isEditing ? (
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full max-w-xl px-3 py-1 border-2 border-[#b07d3b]/30 rounded-xl text-2xl font-black text-[#0a192f] tracking-tight focus:outline-none focus:border-[#b07d3b] bg-white mt-1"
                />
              ) : (
                <h1 className="text-2xl font-black text-[#0a192f] tracking-tight">{calc.title}</h1>
              )}
              <p className="text-slate-500 font-medium mt-1">
                Dimensionamento Solar Fotovoltaico On-Grid
                {calc.client_id && (
                  <span className="text-[#b07d3b] font-bold">
                    {" · Criado por: " + (calc.client_id.split('@')[0].charAt(0).toUpperCase() + calc.client_id.split('@')[0].slice(1))}
                  </span>
                )}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {isAdmin && (
              isEditing ? (
                <>
                  <button 
                    onClick={handleSaveEdit}
                    disabled={isSaving}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all text-xs cursor-pointer disabled:opacity-75"
                  >
                    {isSaving ? "Salvando..." : "✓ Salvar Alterações"}
                  </button>
                  <button 
                    onClick={handleCancelEdit}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold rounded-xl transition-all text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button 
                    onClick={handleStartEdit}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:text-[#0a192f] hover:border-slate-300 font-bold rounded-xl transition-all text-xs cursor-pointer"
                  >
                    Editar Cálculo
                  </button>
                  
                  <button 
                    onClick={handleApproveAndGenerate}
                    disabled={isApproving}
                    className={`flex items-center gap-1.5 px-4 py-2 font-bold rounded-xl transition-all text-xs cursor-pointer disabled:opacity-75 ${
                      calc.status !== "Aprovado"
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-[#0a192f] hover:bg-[#13233e] text-[#d4a373]"
                    }`}
                  >
                    {isApproving ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : calc.status !== "Aprovado" ? (
                      "✓ Aprovar e Gerar Proposta"
                    ) : (
                      "Gerar Nova Proposta"
                    )}
                  </button>
                </>
              )
            )}
            
            {isAdmin && !isEditing && (
              <button 
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-xl transition-all text-xs cursor-pointer border border-red-200"
              >
                <Trash2 size={14} /> Excluir Registro
              </button>
            )}
          </div>
        </div>

        {/* Resumo rápido de valores */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <p className="text-slate-400 text-2xs font-extrabold uppercase tracking-wider mb-1">Potência Real</p>
            {isEditing ? (
              <input
                type="number"
                value={editSolar.real_system_kwp || 0}
                onChange={(e) => setEditSolar({ ...editSolar, real_system_kwp: Number(e.target.value) })}
                className="w-full max-w-[120px] px-2 py-0.5 border border-slate-200 rounded text-xl font-bold text-[#0a192f] bg-white focus:outline-none focus:border-[#b07d3b]"
              />
            ) : (
              <p className="text-2xl font-black text-[#0a192f]">{solar.real_system_kwp || solar.desired_system_kwp || 0} kWp</p>
            )}
            <p className="text-slate-400 text-3xs font-medium mt-0.5">Calculada: {solar.desired_system_kwp || 0} kWp</p>
          </div>
          
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <p className="text-slate-400 text-2xs font-extrabold uppercase tracking-wider mb-1">Geração Estimada</p>
            {isEditing ? (
              <input
                type="number"
                value={editSolar.estimated_monthly_generation_kwh || 0}
                onChange={(e) => setEditSolar({ ...editSolar, estimated_monthly_generation_kwh: Number(e.target.value) })}
                className="w-full max-w-[120px] px-2 py-0.5 border border-slate-200 rounded text-xl font-bold text-emerald-600 bg-white focus:outline-none focus:border-[#b07d3b]"
              />
            ) : (
              <p className="text-2xl font-black text-emerald-600">{(solar.estimated_monthly_generation_kwh || 0).toFixed(0)} kWh/mês</p>
            )}
            <p className="text-slate-400 text-3xs font-medium mt-0.5">Consumo: {solar.monthly_consumption_kwh || 0} kWh</p>
          </div>

          <div className="bg-[#0a192f] p-4 rounded-2xl text-white shadow-md">
            <p className="text-white/60 text-2xs font-extrabold uppercase tracking-wider mb-1">Preço Final</p>
            {isEditing ? (
              <input
                type="number"
                value={editFinalPrice}
                onChange={(e) => {
                  const fp = Number(e.target.value);
                  setEditFinalPrice(fp);
                  const cost = editItems.reduce((acc, it) => acc + (it.total_price || 0), 0);
                  if (fp > 0) {
                    setEditMargin(Number((((fp - cost) / fp) * 100).toFixed(2)));
                  }
                }}
                className="w-full px-2 py-0.5 border border-white/20 rounded bg-white/10 text-white font-black text-lg focus:outline-none focus:border-white/50"
              />
            ) : (
              <p className="text-2xl font-black text-[#d4a373]">{formatCurrency(calc.final_price || 0)}</p>
            )}
            <p className="text-white/40 text-3xs font-medium mt-0.5">Custo Direto: {formatCurrency(isEditing ? editItems.reduce((acc, it) => acc + (it.total_price || 0), 0) : (calc.internal_cost || 0))}</p>
          </div>
        </div>

        {/* Dados Técnicos */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Calculator className="text-blue-500" size={18} />
            <h3 className="font-black text-[#0a192f] text-base">Parâmetros de Dimensionamento</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-slate-400 text-3xs font-black uppercase block">Consumo Mensal</span>
              {isEditing ? (
                <input
                  type="number"
                  value={editSolar.monthly_consumption_kwh || 0}
                  onChange={(e) => setEditSolar({ ...editSolar, monthly_consumption_kwh: Number(e.target.value) })}
                  className="w-24 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f]"
                />
              ) : (
                <span className="font-bold text-[#0a192f]">{solar.monthly_consumption_kwh || 0} kWh</span>
              )}
            </div>
            <div>
              <span className="text-slate-400 text-3xs font-black uppercase block">Irradiação Média</span>
              <span className="font-bold text-[#0a192f]">{solar.estimated_monthly_generation_kwh && solar.real_system_kwp ? (solar.estimated_monthly_generation_kwh / 30 / solar.real_system_kwp / 0.8).toFixed(2) : "5.1"} kWh/m²dia</span>
            </div>
            <div>
              <span className="text-slate-400 text-3xs font-black uppercase block">Eficiência do Sistema</span>
              {isEditing ? (
                <input
                  type="number"
                  value={editSolar.compensation_percent || 100}
                  onChange={(e) => setEditSolar({ ...editSolar, compensation_percent: Number(e.target.value) })}
                  className="w-16 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f]"
                />
              ) : (
                <span className="font-bold text-[#0a192f]">{solar.compensation_percent || 100}%</span>
              )}
            </div>
            <div>
              <span className="text-slate-400 text-3xs font-black uppercase block">Tipo de Estrutura</span>
              {isEditing ? (
                <select
                  value={editSolar.structure_type || "Telhado"}
                  onChange={(e) => setEditSolar({ ...editSolar, structure_type: e.target.value })}
                  className="px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] bg-white"
                >
                  <option value="Telhado Metalico">Telhado Metálico</option>
                  <option value="Telhado Fibrocimento">Telhado Fibrocimento</option>
                  <option value="Laje">Laje</option>
                  <option value="Solo">Solo</option>
                  <option value="Telhado Cerâmico">Telhado Cerâmico</option>
                </select>
              ) : (
                <span className="font-bold text-[#0a192f]">{solar.structure_type || "Telhado"}</span>
              )}
            </div>
          </div>
        </div>

        {/* Solução e Equipamentos */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Cpu className="text-purple-500" size={18} />
            <h3 className="font-black text-[#0a192f] text-base">Especificação Técnica</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 bg-slate-50 rounded-xl space-y-2">
              <h4 className="font-extrabold text-sm text-[#0a192f]">Painéis Fotovoltaicos</h4>
              <div className="text-xs space-y-1 text-slate-600 font-medium">
                <p>Marca/Modelo: {isEditing ? (
                  <input
                    type="text"
                    value={editSolar.module_brand || ""}
                    onChange={(e) => setEditSolar({ ...editSolar, module_brand: e.target.value })}
                    className="w-32 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.module_brand || "Veeluen"} {solar.module_model || "Solar Premium"}</span>
                )}</p>
                <p>Potência Unitária: {isEditing ? (
                  <input
                    type="number"
                    value={editSolar.module_wp || 0}
                    onChange={(e) => setEditSolar({ ...editSolar, module_wp: Number(e.target.value) })}
                    className="w-20 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.module_wp || 550} Wp</span>
                )}</p>
                <p>Quantidade: {isEditing ? (
                  <input
                    type="number"
                    value={editSolar.module_count || 0}
                    onChange={(e) => setEditSolar({ ...editSolar, module_count: Number(e.target.value) })}
                    className="w-16 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.module_count || 0} módulos</span>
                )}</p>
              </div>
            </div>
            
            <div className="p-4 bg-slate-50 rounded-xl space-y-2">
              <h4 className="font-extrabold text-sm text-[#0a192f]">Inversores</h4>
              <div className="text-xs space-y-1 text-slate-600 font-medium">
                <p>Marca/Modelo: {isEditing ? (
                  <input
                    type="text"
                    value={editSolar.inverter_brand || ""}
                    onChange={(e) => setEditSolar({ ...editSolar, inverter_brand: e.target.value })}
                    className="w-32 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.inverter_brand || "Veeluen"} {solar.inverter_model || "String Inverter"}</span>
                )}</p>
                <p>Capacidade Total: {isEditing ? (
                  <input
                    type="number"
                    value={editSolar.inverter_kw || 0}
                    onChange={(e) => setEditSolar({ ...editSolar, inverter_kw: Number(e.target.value) })}
                    className="w-20 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.inverter_kw || 15} kW</span>
                )}</p>
                <p>Quantidade: {isEditing ? (
                  <input
                    type="number"
                    value={editSolar.inverter_quantity || 0}
                    onChange={(e) => setEditSolar({ ...editSolar, inverter_quantity: Number(e.target.value) })}
                    className="w-16 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] inline-block"
                  />
                ) : (
                  <span className="font-bold text-[#0a192f]">{solar.inverter_quantity || 0} un</span>
                )}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabela de Itens de Custos */}
        {(items.length > 0 || isEditing) && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-[#0a192f] text-base">Composição Detalhada de Custos</h3>
              {isEditing && (
                <button
                  onClick={addEditItem}
                  className="flex items-center gap-1 px-3 py-1.5 bg-[#0a192f] text-[#d4a373] hover:bg-[#13233e] font-bold rounded-lg text-3xs cursor-pointer transition-all"
                >
                  <Plus size={10} /> Adicionar Item
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-100 font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-6 py-3">Categoria</th>
                    <th className="px-6 py-3">Item / Descrição</th>
                    <th className="px-6 py-3 text-center">Qtd</th>
                    <th className="px-6 py-3 text-center">Un.</th>
                    <th className="px-6 py-3 text-right">Valor Unit.</th>
                    <th className="px-6 py-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {items.map((item: any, i: number) => (
                    <tr key={i} className="hover:bg-slate-50/20">
                      <td className="px-6 py-3">
                        {isEditing ? (
                          <select
                            value={item.category}
                            onChange={(e) => updateEditItem(i, "category", e.target.value)}
                            className="px-2 py-1 border border-slate-200 rounded text-3xs font-semibold text-slate-700 bg-white"
                          >
                            <option value="Equipment">Equipamento</option>
                            <option value="Material">Material</option>
                            <option value="Labor">Mão de Obra</option>
                            <option value="Service">Serviço</option>
                          </select>
                        ) : (
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-500 font-bold uppercase tracking-wide text-3xs">
                            {item.category}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={item.item_name}
                              onChange={(e) => updateEditItem(i, "item_name", e.target.value)}
                              placeholder="Nome do item"
                              className="w-full px-2 py-1 border border-slate-200 rounded text-xs font-bold text-[#0a192f] bg-white"
                            />
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) => updateEditItem(i, "description", e.target.value)}
                              placeholder="Descrição"
                              className="w-full px-2 py-0.5 border border-slate-200 rounded text-3xs text-slate-500 bg-white"
                            />
                          </div>
                        ) : (
                          <>
                            <p className="font-bold text-[#0a192f]">{item.item_name}</p>
                            {item.description && <p className="text-slate-400 text-3xs mt-0.5">{item.description}</p>}
                          </>
                        )}
                      </td>
                      <td className="px-6 py-3 text-center">
                        {isEditing ? (
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateEditItem(i, "quantity", Number(e.target.value))}
                            className="w-16 px-1.5 py-1 border border-slate-200 rounded text-xs text-center font-bold text-[#0a192f] bg-white"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="px-6 py-3 text-center">
                        {isEditing ? (
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => updateEditItem(i, "unit", e.target.value)}
                            className="w-12 px-1.5 py-1 border border-slate-200 rounded text-xs text-center text-slate-700 bg-white"
                          />
                        ) : (
                          item.unit
                        )}
                      </td>
                      <td className="px-6 py-3 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            value={item.unit_price}
                            onChange={(e) => updateEditItem(i, "unit_price", Number(e.target.value))}
                            className="w-24 px-1.5 py-1 border border-slate-200 rounded text-xs text-right text-slate-700 bg-white"
                          />
                        ) : (
                          formatCurrency(item.unit_price || 0)
                        )}
                      </td>
                      <td className="px-6 py-3 text-right font-bold text-[#0a192f] flex items-center justify-end gap-2">
                        <span>{formatCurrency(item.total_price || 0)}</span>
                        {isEditing && (
                          <button
                            onClick={() => removeEditItem(i)}
                            className="p-1 text-slate-300 hover:text-red-600 rounded hover:bg-slate-100 transition-all cursor-pointer"
                            title="Remover Item"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Análise de Margens */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <LineChart className="text-rose-500" size={18} />
            <h3 className="font-black text-[#0a192f] text-base">Análise Comercial</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 text-3xs font-black uppercase block">Margem de Lucro</span>
              {isEditing ? (
                <div className="flex items-center gap-1 mt-1">
                  <input
                    type="number"
                    value={editMargin}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setEditMargin(m);
                      const cost = editItems.reduce((acc, it) => acc + (it.total_price || 0), 0);
                      if (m < 100) {
                        setEditFinalPrice(Number((cost / (1 - m / 100)).toFixed(2)));
                      }
                    }}
                    className="w-16 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-bold text-[#0a192f] bg-white focus:outline-none"
                  />
                  <span className="text-slate-500 font-bold">%</span>
                </div>
              ) : (
                <span className="font-bold text-[#0a192f] text-sm">{calc.profit_margin_percent || 0}%</span>
              )}
            </div>
            
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 text-3xs font-black uppercase block">Impostos Inclusos</span>
              <span className="font-bold text-rose-600 text-sm">
                {formatCurrency(((isEditing ? editFinalPrice : calc.final_price) * 12) / 100)} (12%)
              </span>
            </div>
            
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 text-3xs font-black uppercase block">Comissão Equipe</span>
              <span className="font-bold text-rose-600 text-sm">
                {formatCurrency(((isEditing ? editFinalPrice : calc.final_price) * 5) / 100)} (5%)
              </span>
            </div>
            
            <div className="p-3 bg-emerald-50 rounded-lg text-emerald-800">
              <span className="text-emerald-500 text-3xs font-black uppercase block">Retorno Estimado</span>
              <span className="font-black text-emerald-700 text-sm">
                {formatCurrency(((isEditing ? editFinalPrice : calc.final_price) * (isEditing ? editMargin : (calc.profit_margin_percent || 30))) / 100)}
              </span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
