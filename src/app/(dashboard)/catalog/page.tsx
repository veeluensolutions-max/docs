"use client";

import { useState, useEffect } from "react";
import { Package, Plus, Trash2, Save, CheckCircle2, Search } from "lucide-react";
import { useCompany } from "@/components/company/CompanyContext";

interface CatalogCostItem {
  id: string;
  companySlug: string;
  description: string;
  category: "CT" | "CL" | "CI";
  unit: string;
  unit_value: number;
  notes?: string;
}

const DEFAULT_CATALOG: CatalogCostItem[] = [
  { id: "cat-1", companySlug: "excelencia-ambiental", description: "Diária Técnico de Segurança / Higiene", category: "CT", unit: "dia", unit_value: 100, notes: "Base padrão campo" },
  { id: "cat-2", companySlug: "excelencia-ambiental", description: "Hora Engenharia (Análise / Revisão)", category: "CT", unit: "hora", unit_value: 100, notes: "Responsabilidade técnica" },
  { id: "cat-3", companySlug: "excelencia-ambiental", description: "Campanha Equipamentos (Dosímetro / IBUTG)", category: "CT", unit: "campanha", unit_value: 1000, notes: "Equipamentos calibrados" },
  { id: "cat-4", companySlug: "excelencia-ambiental", description: "Conjunto de Relatórios Técnicos", category: "CT", unit: "conjunto", unit_value: 200, notes: "Laudos NHO 01 / NHO 06" },
  { id: "cat-5", companySlug: "excelencia-ambiental", description: "Hospedagem Padrão", category: "CL", unit: "noite", unit_value: 300, notes: "Hotel padrão corporativo" },
  { id: "cat-6", companySlug: "excelencia-ambiental", description: "Alimentação em Viagem", category: "CL", unit: "dia", unit_value: 100, notes: "Por profissional" },
  { id: "cat-7", companySlug: "veeluen-solutions", description: "Engenheiro Mecânico PH (NR-13)", category: "CT", unit: "dia", unit_value: 900, notes: "Inspeção caldeiras e vasos" },
  { id: "cat-8", companySlug: "veeluen-solutions", description: "Visita Técnica Operacional de ETE", category: "CT", unit: "visita", unit_value: 250, notes: "Coleta e monitoramento" },
  { id: "cat-9", companySlug: "veeluen-solutions", description: "Análise Laboratorial Efluente (DBO/DQO)", category: "CT", unit: "coleta", unit_value: 450, notes: "Laboratório acreditado" },
  { id: "cat-10", companySlug: "veeluen-solutions", description: "Emissão de ART (CREA)", category: "CT", unit: "un", unit_value: 250, notes: "Taxa + elaboração" },
];

const formatBRL = (v: number) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function CatalogPage() {
  const { activeCompany } = useCompany();
  const [items, setItems] = useState<CatalogCostItem[]>(DEFAULT_CATALOG);
  const [search, setSearch] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  // Novo item
  const [desc, setDesc] = useState("");
  const [category, setCategory] = useState<"CT" | "CL" | "CI">("CT");
  const [unit, setUnit] = useState("un");
  const [unitValue, setUnitValue] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem("vellia-cost-catalog");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) setItems(parsed);
      } catch {}
    }
  }, []);

  const persist = (next: CatalogCostItem[]) => {
    setItems(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("vellia-cost-catalog", JSON.stringify(next));
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim() || !unitValue) return;
    const newItem: CatalogCostItem = {
      id: `cat-${Date.now()}`,
      companySlug: activeCompany.slug,
      description: desc.trim(),
      category,
      unit: unit.trim() || "un",
      unit_value: Number(unitValue) || 0,
      notes: notes.trim(),
    };
    persist([newItem, ...items]);
    setDesc("");
    setUnitValue("");
    setNotes("");
  };

  const handleUpdateValue = (id: string, val: number) => {
    persist(items.map((it) => (it.id === id ? { ...it, unit_value: val } : it)));
  };

  const handleRemove = (id: string) => {
    persist(items.filter((it) => it.id !== id));
  };

  const companyItems = items.filter(
    (it) =>
      it.companySlug === activeCompany.slug &&
      it.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
              <Package size={24} />
            </span>
            Catálogo de Custos
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Tabela de custos padrão de <strong>{activeCompany.name}</strong> (CT Técnico, CL Logística e CI Indiretos).
          </p>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 size={14} /> Catálogo salvo automaticamente
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Formulário Novo Custo */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit"
        >
          <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
            Novo Item de Custo
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Descrição *</label>
            <input
              type="text"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ex: Diária Engenheiro de Campo"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Grupo</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as "CT" | "CL" | "CI")}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
              >
                <option value="CT">CT — Técnico</option>
                <option value="CL">CL — Logística</option>
                <option value="CI">CI — Indireto</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Unidade</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="dia / hora / km"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Valor Unitário (R$) *</label>
            <input
              type="number"
              required
              min={0}
              step="0.01"
              value={unitValue}
              onChange={(e) => setUnitValue(e.target.value)}
              placeholder="0,00"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Observação / Fonte</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Tabela 2026 / Fornecedor X"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 cursor-pointer shadow-md"
          >
            <Plus size={15} />
            Adicionar ao Catálogo
          </button>
        </form>

        {/* Tabela */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
              Itens de {activeCompany.name} ({companyItems.length})
            </h2>
            <div className="relative w-60">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar item..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] text-slate-400 uppercase">
                  <th className="px-5 py-3 text-left">Descrição</th>
                  <th className="px-5 py-3 text-left">Grupo</th>
                  <th className="px-5 py-3 text-left">Unid.</th>
                  <th className="px-5 py-3 text-right">Valor (R$)</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companyItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      Nenhum item cadastrado para {activeCompany.name}.
                    </td>
                  </tr>
                ) : (
                  companyItems.map((it) => (
                    <tr key={it.id} className="hover:bg-[#fdfbf7]">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-[#0a192f]">{it.description}</p>
                        {it.notes && <p className="text-[11px] text-slate-400">{it.notes}</p>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-100 text-slate-700">
                          {it.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">{it.unit}</td>
                      <td className="px-5 py-3.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.unit_value}
                          onChange={(e) => handleUpdateValue(it.id, Number(e.target.value))}
                          className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-right font-extrabold text-[#0a192f]"
                        />
                        <span className="sr-only">{formatBRL(it.unit_value)}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(it.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remover item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
            <Save size={12} /> Alterações nos valores são salvas automaticamente por empresa.
          </div>
        </div>
      </div>
    </div>
  );
}
