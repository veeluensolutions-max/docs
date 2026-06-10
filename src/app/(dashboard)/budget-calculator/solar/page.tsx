"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Sun, FileText, Trash2, ArrowLeft, ArrowUpRight, Edit3 } from "lucide-react";
import { apiFetch } from "@/lib/api";

const getStatusLabel = (status: string) => {
  if (status === "Finalizado") return "Acompanhando Aprovação";
  return status;
};

export default function SolarCalculatorListPage() {
  const [calculations, setCalculations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadCalculations = async () => {
    setLoading(true);
    try {
      const response = await apiFetch<any[]>("/v1/budget-calculations");
      // Filter only solar type
      const solarCalcs = response.filter(c => c.calculator_type === "solar");
      setCalculations(solarCalcs);
    } catch (err) {
      console.error("Erro ao carregar orçamentos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalculations();
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      setIsAdmin(storedRole === "admin");
    }
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm("Deseja realmente excluir este dimensionamento?")) return;
    try {
      await apiFetch(`/v1/budget-calculations/${id}`, { method: "DELETE" });
      alert("Dimensionamento excluído com sucesso!");
      loadCalculations();
    } catch (err: any) {
      alert("Erro ao excluir: " + err.message);
    }
  };

  return (
    <div className="flex-1 bg-[#fdfbf7] p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Back and Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/budget-calculator"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-[#0a192f] transition-all"
            >
              <ArrowLeft size={14} />
              Voltar para Serviços
            </Link>
            <div className="flex items-center gap-3 mt-1">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Sun size={22} />
              </div>
              <div>
                <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Cálculos Solar Fotovoltaica</h1>
                <p className="text-slate-500 font-medium text-sm">
                  Histórico de dimensionamentos e geração de propostas comerciais.
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/budget-calculator/solar/new"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 cursor-pointer"
          >
            <Plus size={18} />
            Novo Dimensionamento
          </Link>
        </div>

        {/* Calculations Table/List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-black text-[#0a192f] text-base">Últimos Dimensionamentos</h3>
            <span className="text-slate-400 text-xs font-medium">{calculations.length} registros</span>
          </div>

          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-slate-400 text-xs font-bold">Buscando registros...</p>
            </div>
          ) : calculations.length === 0 ? (
            <div className="p-12 text-center text-slate-400 font-semibold text-sm">
              Nenhum dimensionamento encontrado. Clique em "Novo Dimensionamento" para começar!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-100">
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider">Código</th>
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider">Orçamento / Cliente</th>
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider">Data</th>
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider">Valor Estimado</th>
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-slate-500 font-bold text-xs uppercase tracking-wider text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calculations.map((calc) => (
                    <tr key={calc.id} className="hover:bg-slate-50/50 transition-all duration-200">
                      <td className="px-6 py-4 text-xs font-bold text-slate-400">CALC-{String(calc.id).padStart(3, "0")}</td>
                      <td className="px-6 py-4 text-sm font-black text-[#0a192f]">{calc.title}</td>
                      <td className="px-6 py-4 text-xs font-medium text-slate-500">
                        {new Date(calc.created_at).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-6 py-4 text-xs font-extrabold text-[#d4a373]">
                        {calc.final_price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-2xs font-extrabold uppercase tracking-wider ${
                            calc.status === "Aprovado"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                              : calc.status === "Finalizado"
                              ? "bg-blue-50 text-blue-700 border border-blue-100"
                              : "bg-amber-50 text-amber-700 border border-amber-100"
                          }`}
                        >
                          {getStatusLabel(calc.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-right space-x-2">
                        <Link
                          href={`/budget-calculator/solar/${calc.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0a192f]/5 text-[#0a192f] font-bold rounded-lg hover:bg-[#0a192f] hover:text-white transition-all cursor-pointer"
                        >
                          Visualizar
                          <ArrowUpRight size={12} />
                        </Link>
                        {isAdmin && (
                          <Link
                            href={`/budget-calculator/solar/${calc.id}?edit=true`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 font-bold rounded-lg hover:bg-blue-600 hover:text-white transition-all cursor-pointer"
                            title="Editar"
                          >
                            Editar
                            <Edit3 size={12} />
                          </Link>
                        )}
                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(calc.id)}
                            className="p-2 text-slate-300 hover:text-red-600 rounded-lg hover:bg-slate-100 transition-all cursor-pointer inline-flex items-center"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
