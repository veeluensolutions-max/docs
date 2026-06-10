"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Save, FileText, X, Sun, Calculator, BadgeDollarSign, Cpu, Settings, LineChart, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { calculateSolarBudget, SolarCalculatorInput, SolarCalculatorResult } from "@/lib/calculators/solar";
import { apiFetch } from "@/lib/api";

export default function NewSolarCalculatorPage() {
  const router = useRouter();

  // 1. Dados do Projeto
  const [client, setClient] = useState("Fazenda Boa Vista");
  const [city, setCity] = useState("Uberlândia - MG");
  const [energyTariff, setEnergyTariff] = useState(0.85); // R$/kWh
  const [connectionType, setConnectionType] = useState("Trifásico");

  // 2. Dimensionamento
  const [avgCons, setAvgCons] = useState(1500); // kWh/mês
  const [irradiation, setIrradiation] = useState(5.1); // kWh/m²dia
  const [efficiency, setEfficiency] = useState(80); // %

  // Auto-calculated desired system size
  const calculatedKwp = avgCons / (30 * irradiation * (efficiency / 100));
  const [desiredSystemKwp, setDesiredSystemKwp] = useState(Number(calculatedKwp.toFixed(2)));

  // Keep desired kWp synchronized when inputs change
  useEffect(() => {
    setDesiredSystemKwp(Number(calculatedKwp.toFixed(2)));
  }, [avgCons, irradiation, efficiency]);

  // 3. Equipamentos
  const [moduleWp, setModuleWp] = useState(550); // Watts
  const [moduleUnitPrice, setModuleUnitPrice] = useState(480); // R$
  const [inverterQuantity, setInverterQuantity] = useState(1);
  const [inverterUnitPrice, setInverterUnitPrice] = useState(7200); // R$

  // 4. Materiais Adicionais
  const [structureCostPerModule, setStructureCostPerModule] = useState(80); // R$ por módulo
  const [structureFixedCost, setStructureFixedCost] = useState(1200); // R$ fixo estrutura
  const [otherMaterialsCost, setOtherMaterialsCost] = useState(3300); // R$ outros (cabos, conectores, stringbox)

  // 5. Serviços e Custos Operacionais
  const [laborCostMode, setLaborCostMode] = useState<"per_kwp" | "fixed">("fixed");
  const [laborCostPerKwp, setLaborCostPerKwp] = useState(150); // R$ / kWp
  const [fixedLaborCost, setFixedLaborCost] = useState(8500); // R$ fixo

  const [projectCost, setProjectCost] = useState(2000);
  const [artCost, setArtCost] = useState(100);
  const [homologationCost, setHomologationCost] = useState(500);
  const [freightCost, setFreightCost] = useState(1200);
  const [displacementCost, setDisplacementCost] = useState(800);
  const [equipmentRentalCost, setEquipmentRentalCost] = useState(1500);
  const [contingencyPercent, setContingencyPercent] = useState(3); // % reserva técnica

  // 6. Comercial
  const [profitMarginPercent, setProfitMarginPercent] = useState(30); // Margem de lucro %
  const [taxPercent, setTaxPercent] = useState(12); // Impostos %
  const [commissionPercent, setCommissionPercent] = useState(5); // Comissão %
  const [discountValue, setDiscountValue] = useState(0); // Desconto em R$

  // Calculations result state
  const [result, setResult] = useState<SolarCalculatorResult | null>(null);

  // Client loading states
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");

  useEffect(() => {
    async function loadClients() {
      try {
        const response = await apiFetch<any[]>(`/v1/contacts`);
        setClients(response.map(c => ({ id: String(c.id), name: c.name })));
      } catch (err) {
        console.error("Erro ao buscar clientes:", err);
      }
    }
    loadClients();
  }, []);

  useEffect(() => {
    // Estimativa de geração mensal por kWp
    const monthlyProductionPerKwp = irradiation * 30 * (efficiency / 100);

    const input: SolarCalculatorInput = {
      desiredSystemKwp,
      moduleWp,
      moduleUnitPrice,
      inverterQuantity,
      inverterUnitPrice,
      structureCostPerModule,
      structureFixedCost,
      otherMaterialsCost,
      laborCostMode,
      laborCostPerKwp,
      fixedLaborCost,
      projectCost,
      artCost,
      homologationCost,
      freightCost,
      displacementCost,
      equipmentRentalCost,
      contingencyPercent,
      profitMarginPercent,
      taxPercent,
      commissionPercent,
      discountValue,
      monthlyProductionPerKwp,
    };

    const budgetResult = calculateSolarBudget(input);
    setResult(budgetResult);
  }, [
    desiredSystemKwp,
    moduleWp,
    moduleUnitPrice,
    inverterQuantity,
    inverterUnitPrice,
    structureCostPerModule,
    structureFixedCost,
    otherMaterialsCost,
    laborCostMode,
    laborCostPerKwp,
    fixedLaborCost,
    projectCost,
    artCost,
    homologationCost,
    freightCost,
    displacementCost,
    equipmentRentalCost,
    contingencyPercent,
    profitMarginPercent,
    taxPercent,
    commissionPercent,
    discountValue,
    irradiation,
    efficiency,
  ]);

  const handleSave = async () => {
    if (!result) return;
    try {
      const finalClientName = selectedClientId ? (clients.find(c => c.id === selectedClientId)?.name || client) : client;
      
      const payload = {
        calculator_type: "solar",
        title: `Orçamento Solar - ${finalClientName}`,
        status: "Rascunho",
        internal_cost: result.directCost,
        final_price: result.finalPrice,
        profit_margin_percent: profitMarginPercent,
        solarDetail: {
          desired_system_kwp: desiredSystemKwp,
          monthly_consumption_kwh: avgCons,
          compensation_percent: 100,
          module_brand: "Veeluen",
          module_model: "Solar Premium",
          module_wp: moduleWp,
          module_count: result.moduleCount,
          real_system_kwp: result.realSystemKwp,
          estimated_monthly_generation_kwh: result.estimatedMonthlyGenerationKwh,
          inverter_type: "Inversor String",
          inverter_brand: "Veeluen",
          inverter_model: "String Inverter",
          inverter_kw: inverterQuantity > 0 ? inverterQuantity * 15 : 0,
          inverter_quantity: inverterQuantity,
          structure_type: "Telhado",
          direct_cost: result.directCost,
          final_price: result.finalPrice
        },
        items: [
          { category: 'Equipment', item_name: `Módulos Fotovoltaicos ${moduleWp}Wp`, description: 'Módulos solares de alta eficiência', unit: 'un', quantity: result.moduleCount, unit_price: moduleUnitPrice, total_price: result.moduleCost },
          { category: 'Equipment', item_name: 'Inversores Solar', description: 'Inversor solar homologado', unit: 'un', quantity: inverterQuantity, unit_price: inverterUnitPrice, total_price: result.inverterCost },
          { category: 'Material', item_name: 'Estrutura de Fixação', description: 'Estrutura de fixação de alumínio', unit: 'un', quantity: result.moduleCount, unit_price: structureCostPerModule, total_price: result.structureCost },
          { category: 'Material', item_name: 'Cabos, Quadro e Stringbox', description: 'Materiais adicionais elétricos', unit: 'un', quantity: 1, unit_price: otherMaterialsCost, total_price: otherMaterialsCost },
          { category: 'Labor', item_name: 'Mão de Obra de Instalação', description: 'Serviço de montagem e conexão', unit: 'un', quantity: 1, unit_price: result.laborCost, total_price: result.laborCost },
          { category: 'Service', item_name: 'Projeto e Homologação', description: 'Projeto, homologação, ART', unit: 'un', quantity: 1, unit_price: (projectCost + artCost + homologationCost), total_price: (projectCost + artCost + homologationCost) },
          { category: 'Service', item_name: 'Frete e Deslocamento', description: 'Logística de equipe e entrega de kit', unit: 'un', quantity: 1, unit_price: (freightCost + displacementCost + equipmentRentalCost), total_price: (freightCost + displacementCost + equipmentRentalCost) }
        ]
      };

      await apiFetch("/v1/budget-calculations", {
        method: "POST",
        bodyData: {
          ...payload,
          client_id: selectedClientId || "0"
        }
      });

      alert("Dimensionamento salvo com sucesso!");
      router.push("/budget-calculator/solar");
    } catch (err: any) {
      console.error(err);
      alert("Erro ao salvar o dimensionamento: " + err.message);
    }
  };

  const handleGenerateProposal = async () => {
    if (!result) return;
    try {
      const finalClientName = selectedClientId ? (clients.find(c => c.id === selectedClientId)?.name || client) : client;
      
      const payload = {
        calculator_type: "solar",
        title: `Orçamento Solar - ${finalClientName}`,
        status: "Finalizado",
        internal_cost: result.directCost,
        final_price: result.finalPrice,
        profit_margin_percent: profitMarginPercent,
        solarDetail: {
          desired_system_kwp: desiredSystemKwp,
          monthly_consumption_kwh: avgCons,
          compensation_percent: 100,
          module_brand: "Veeluen",
          module_model: "Solar Premium",
          module_wp: moduleWp,
          module_count: result.moduleCount,
          real_system_kwp: result.realSystemKwp,
          estimated_monthly_generation_kwh: result.estimatedMonthlyGenerationKwh,
          inverter_type: "Inversor String",
          inverter_brand: "Veeluen",
          inverter_model: "String Inverter",
          inverter_kw: inverterQuantity > 0 ? inverterQuantity * 15 : 0,
          inverter_quantity: inverterQuantity,
          structure_type: "Telhado",
          direct_cost: result.directCost,
          final_price: result.finalPrice
        },
        items: [
          { category: 'Equipment', item_name: `Módulos Fotovoltaicos ${moduleWp}Wp`, description: 'Módulos solares de alta eficiência', unit: 'un', quantity: result.moduleCount, unit_price: moduleUnitPrice, total_price: result.moduleCost },
          { category: 'Equipment', item_name: 'Inversores Solar', description: 'Inversor solar homologado', unit: 'un', quantity: inverterQuantity, unit_price: inverterUnitPrice, total_price: result.inverterCost },
          { category: 'Material', item_name: 'Estrutura de Fixação', description: 'Estrutura de fixação de alumínio', unit: 'un', quantity: result.moduleCount, unit_price: structureCostPerModule, total_price: result.structureCost },
          { category: 'Material', item_name: 'Cabos, Quadro e Stringbox', description: 'Materiais adicionais elétricos', unit: 'un', quantity: 1, unit_price: otherMaterialsCost, total_price: otherMaterialsCost },
          { category: 'Labor', item_name: 'Mão de Obra de Instalação', description: 'Serviço de montagem e conexão', unit: 'un', quantity: 1, unit_price: result.laborCost, total_price: result.laborCost },
          { category: 'Service', item_name: 'Projeto e Homologação', description: 'Projeto, homologação, ART', unit: 'un', quantity: 1, unit_price: (projectCost + artCost + homologationCost), total_price: (projectCost + artCost + homologationCost) },
          { category: 'Service', item_name: 'Frete e Deslocamento', description: 'Logística de equipe e entrega de kit', unit: 'un', quantity: 1, unit_price: (freightCost + displacementCost + equipmentRentalCost), total_price: (freightCost + displacementCost + equipmentRentalCost) }
        ]
      };

      await apiFetch("/v1/budget-calculations", {
        method: "POST",
        bodyData: {
          ...payload,
          client_id: selectedClientId || "0"
        }
      });

      alert("Orçamento finalizado e salvo! Redirecionando...");
      router.push("/budget-calculator/solar");
    } catch (err: any) {
      console.error(err);
      alert("Erro ao finalizar o dimensionamento: " + err.message);
    }
  };

  return (
    <div className="flex-1 bg-[#fdfbf7] p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Back and Title */}
        <div className="space-y-1">
          <Link
            href="/budget-calculator/solar"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-[#0a192f] transition-all"
          >
            <ArrowLeft size={14} />
            Voltar para Listagem
          </Link>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Calculadora Solar Fotovoltaica</h1>
          <p className="text-slate-500 font-medium text-sm">
            Configure e refine com precisão técnica e comercial todos os custos do sistema fotovoltaico.
          </p>
        </div>

        {/* Form Sections Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form Fields (Left Column) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Seção 1: Dados do Projeto */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Sun className="text-amber-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Dados do Projeto</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Cliente</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={selectedClientId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setSelectedClientId(cid);
                        const selected = clients.find(c => c.id === cid);
                        if (selected) {
                          setClient(selected.name);
                        }
                      }}
                      className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                    >
                      <option value="">Outro / Digitar manualmente</option>
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    {!selectedClientId && (
                      <input
                        type="text"
                        placeholder="Nome do cliente"
                        value={client}
                        onChange={(e) => setClient(e.target.value)}
                        className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                      />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Cidade / UF</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Tarifa de Energia (R$ / kWh)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={energyTariff}
                    onChange={(e) => setEnergyTariff(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Tipo de Conexão</label>
                  <select
                    value={connectionType}
                    onChange={(e) => setConnectionType(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  >
                    <option value="Monofásico">Monofásico</option>
                    <option value="Bifásico">Bifásico</option>
                    <option value="Trifásico">Trifásico</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Seção 2: Dimensionamento */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Calculator className="text-blue-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Dimensionamento</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Consumo Médio (kWh/mês)</label>
                  <input
                    type="number"
                    value={avgCons}
                    onChange={(e) => setAvgCons(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Irradiação (kWh/m²dia)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={irradiation}
                    onChange={(e) => setIrradiation(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Eficiência (%)</label>
                  <input
                    type="number"
                    value={efficiency}
                    onChange={(e) => setEfficiency(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-semibold text-[#0a192f] transition-all"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Potência Alvo Desejada (kWp)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={desiredSystemKwp}
                    onChange={(e) => setDesiredSystemKwp(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-amber-500/5 border border-amber-500/20 rounded-xl focus:outline-none focus:border-[#d4a373] text-sm font-bold text-[#0a192f] transition-all"
                  />
                </div>
                <div className="p-4 bg-[#0a192f]/5 border border-[#0a192f]/10 rounded-xl flex flex-col justify-center">
                  <span className="text-slate-400 text-2xs font-extrabold uppercase tracking-wider">Potência Real Instalada</span>
                  <span className="text-[#0a192f] font-black text-lg mt-0.5">{result?.realSystemKwp || 0} kWp</span>
                </div>
              </div>

              <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl flex items-center justify-between text-xs font-bold">
                <span>Geração Estimada Mensal:</span>
                <span className="text-emerald-700 font-extrabold text-sm">{result?.estimatedMonthlyGenerationKwh.toFixed(0) || 0} kWh</span>
              </div>
            </div>

            {/* Seção 3: Equipamentos */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Cpu className="text-purple-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Equipamentos</h3>
              </div>
              
              {/* Painel Módulos */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-extrabold text-sm text-[#0a192f]">Módulos Fotovoltaicos</h4>
                  <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-bold">Qtd Calculada: {result?.moduleCount || 0}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Potência do Módulo (Wp)</label>
                    <input
                      type="number"
                      value={moduleWp}
                      onChange={(e) => setModuleWp(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Preço Unitário do Módulo (R$)</label>
                    <input
                      type="number"
                      value={moduleUnitPrice}
                      onChange={(e) => setModuleUnitPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                </div>
                <div className="flex justify-between text-xs text-slate-400 font-medium pt-1">
                  <span>Custo Total Módulos:</span>
                  <span className="font-bold text-[#0a192f]">
                    {result?.moduleCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
              </div>

              {/* Painel Inversores */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-3">
                <h4 className="font-extrabold text-sm text-[#0a192f]">Inversores</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Quantidade</label>
                    <input
                      type="number"
                      value={inverterQuantity}
                      onChange={(e) => setInverterQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Preço Unitário (R$)</label>
                    <input
                      type="number"
                      value={inverterUnitPrice}
                      onChange={(e) => setInverterUnitPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                  <div className="flex flex-col justify-end text-right">
                    <span className="text-2xs text-slate-400 font-bold mb-1">Total Inversores</span>
                    <span className="text-sm font-black text-[#0a192f]">
                      {result?.inverterCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Seção 4: Materiais adicionais */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Settings className="text-emerald-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Materiais Adicionais</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Estrutura Unitário (R$/mód)</label>
                  <input
                    type="number"
                    value={structureCostPerModule}
                    onChange={(e) => setStructureCostPerModule(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Estrutura Fixo (R$)</label>
                  <input
                    type="number"
                    value={structureFixedCost}
                    onChange={(e) => setStructureFixedCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Outros Materiais (R$)</label>
                  <input
                    type="number"
                    value={otherMaterialsCost}
                    onChange={(e) => setOtherMaterialsCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                  />
                </div>
              </div>
              <div className="flex justify-between text-xs font-bold text-slate-500 pt-1">
                <span>Custo Estrutura: {result?.structureCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
                <span className="text-emerald-600">Total Materiais: {result?.materialCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              </div>
            </div>

            {/* Seção 5: Serviços e Custos Operacionais */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <BadgeDollarSign className="text-indigo-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Serviços e Custos Operacionais</h3>
              </div>

              {/* Lógica de Mão de Obra */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-[#0a192f]">Mão de Obra / Instalação</h4>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setLaborCostMode("fixed")}
                      className={`px-3 py-1 text-2xs font-extrabold uppercase rounded-lg border transition-all ${
                        laborCostMode === "fixed" ? "bg-[#0a192f] text-white border-[#0a192f]" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Fixo
                    </button>
                    <button
                      onClick={() => setLaborCostMode("per_kwp")}
                      className={`px-3 py-1 text-2xs font-extrabold uppercase rounded-lg border transition-all ${
                        laborCostMode === "per_kwp" ? "bg-[#0a192f] text-white border-[#0a192f]" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Por kWp
                    </button>
                  </div>
                </div>
                
                {laborCostMode === "fixed" ? (
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Mão de Obra Fixa (R$)</label>
                    <input
                      type="number"
                      value={fixedLaborCost}
                      onChange={(e) => setFixedLaborCost(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-slate-400 text-xs font-bold mb-1">Valor por kWp instalado (R$/kWp)</label>
                    <input
                      type="number"
                      value={laborCostPerKwp}
                      onChange={(e) => setLaborCostPerKwp(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm text-[#0a192f] font-bold"
                    />
                  </div>
                )}
                <div className="text-right text-xs font-extrabold text-[#0a192f]">
                  Custo Mão de Obra: {result?.laborCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </div>
              </div>

              {/* Custos Operacionais Adicionais */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Projeto (R$)</label>
                  <input
                    type="number"
                    value={projectCost}
                    onChange={(e) => setProjectCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">ART (R$)</label>
                  <input
                    type="number"
                    value={artCost}
                    onChange={(e) => setArtCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Homologação (R$)</label>
                  <input
                    type="number"
                    value={homologationCost}
                    onChange={(e) => setHomologationCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Frete (R$)</label>
                  <input
                    type="number"
                    value={freightCost}
                    onChange={(e) => setFreightCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Deslocamento (R$)</label>
                  <input
                    type="number"
                    value={displacementCost}
                    onChange={(e) => setDisplacementCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Locação Equip. (R$)</label>
                  <input
                    type="number"
                    value={equipmentRentalCost}
                    onChange={(e) => setEquipmentRentalCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
              </div>

              {/* Reserva Técnica */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-slate-500 text-xs font-bold">Reserva Técnica (Contingência):</span>
                  <span className="text-[#0a192f] text-xs font-bold">{contingencyPercent}% ({result?.contingencyCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })})</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={contingencyPercent}
                  onChange={(e) => setContingencyPercent(Number(e.target.value))}
                  className="w-full accent-[#0a192f]"
                />
              </div>
            </div>
          </div>

          {/* Sidebar Sizing / Commercial / Internal Result (Right Column) */}
          <div className="space-y-6">
            
            {/* Seção 6: Comercial */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <LineChart className="text-rose-500" size={18} />
                <h3 className="font-black text-[#0a192f] text-base">Comercial</h3>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-450 text-xs font-bold">Margem de Lucro:</span>
                    <span className="text-[#0a192f] text-xs font-bold">{profitMarginPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="60"
                    value={profitMarginPercent}
                    onChange={(e) => setProfitMarginPercent(Number(e.target.value))}
                    className="w-full accent-[#0a192f]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-450 text-xs font-bold">Impostos:</span>
                    <span className="text-[#0a192f] text-xs font-bold">{taxPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="25"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                    className="w-full accent-[#0a192f]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-450 text-xs font-bold">Comissão:</span>
                    <span className="text-[#0a192f] text-xs font-bold">{commissionPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15"
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(Number(e.target.value))}
                    className="w-full accent-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-xs font-bold mb-1">Desconto Comercial (R$)</label>
                  <input
                    type="number"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-sm font-bold text-[#0a192f]"
                  />
                </div>
              </div>
            </div>

            {/* Seção 7: Resultado Interno */}
            <div className="bg-[#0a192f] text-white p-6 rounded-2xl shadow-xl shadow-[#0a192f]/10 space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-[#d4a373]/10 rounded-full blur-xl"></div>
              
              <div className="border-b border-white/10 pb-3 flex items-center gap-2">
                <BadgeDollarSign className="text-[#d4a373]" size={18} />
                <h3 className="font-black text-[#d4a373] text-base">Resultado Interno</h3>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 font-medium">Custo Direto:</span>
                  <span className="font-bold">
                    {result?.directCost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 font-medium">Preço com Margem:</span>
                  <span className="font-bold">
                    {result?.salePrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 font-medium">Impostos ({taxPercent}%):</span>
                  <span className="font-bold text-rose-300">
                    {result?.taxValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 font-medium">Comissão ({commissionPercent}%):</span>
                  <span className="font-bold text-rose-300">
                    {result?.commissionValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 font-medium">Lucro Estimado:</span>
                  <span className="font-bold text-emerald-400">
                    {result?.profitValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>

                <div className="border-t border-white/15 pt-4 flex flex-col gap-1">
                  <span className="text-white/50 text-2xs font-extrabold uppercase tracking-wider">
                    Valor Final para Cliente
                  </span>
                  <span className="text-2xl font-black text-[#d4a373]">
                    {result?.finalPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"}
                  </span>
                </div>
              </div>
            </div>

            {/* Seção 8: Ações */}
            <div className="flex flex-col gap-3">
              <button
                onClick={handleGenerateProposal}
                className="w-full flex items-center justify-center gap-2 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-md cursor-pointer"
              >
                <FileText size={16} />
                Gerar Proposta Comercial
              </button>
              <button
                onClick={handleSave}
                className="w-full flex items-center justify-center gap-2 py-3 bg-white border border-slate-200 text-[#0a192f] font-bold rounded-xl hover:bg-slate-50 transition-all cursor-pointer"
              >
                <Save size={16} />
                Salvar Rascunho
              </button>
              <Link
                href="/budget-calculator/solar"
                className="w-full flex items-center justify-center gap-2 py-3 border border-transparent text-slate-400 hover:text-[#0a192f] font-bold rounded-xl hover:bg-slate-100 transition-all text-center text-sm cursor-pointer"
              >
                <X size={16} />
                Cancelar
              </Link>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
