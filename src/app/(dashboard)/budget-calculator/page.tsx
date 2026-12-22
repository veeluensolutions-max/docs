"use client";

import Link from "next/link";
import { Sun, Droplet, Leaf, Truck, ShieldAlert, Award, Thermometer } from "lucide-react";
import { useCompany } from "@/components/company/CompanyContext";

const services = [
  {
    id: "solar",
    companySlugs: ["veeluen-solutions"],
    name: "Energia Solar Fotovoltaica",
    description: "Dimensionamento técnico e comercial completo para projetos de energia solar.",
    icon: Sun,
    active: true,
    href: "/budget-calculator/solar",
    tag: "Ativo",
  },
  {
    id: "noise-heat",
    companySlugs: ["veeluen-solutions", "excelencia-ambiental"],
    name: "Ruído e Calor (SST)",
    description: "Engenharia de custos, dosimetria (NHO 01), calor IBUTG (NHO 06), cenários logísticos e formação de preço.",
    icon: Thermometer,
    active: true,
    href: "/budget-calculator/noise-heat",
    tag: "Ativo",
  },
  {
    id: "nr13",
    companySlugs: ["veeluen-solutions"],
    name: "NR-13",
    description: "Inspeção de caldeiras, vasos de pressão, tubulações e tanques metálicos com ensaios, ART e formação de preço.",
    icon: ShieldAlert,
    active: true,
    href: "/budget-calculator/nr13",
    tag: "Ativo",
  },
  {
    id: "ete",
    companySlugs: ["veeluen-solutions"],
    name: "Gestão de ETE",
    description: "Estações de Tratamento de Efluentes com cálculos operacionais, insumos químicos, análises laboratoriais e formação de preço.",
    icon: Droplet,
    active: true,
    href: "/budget-calculator/ete",
    tag: "Ativo",
  },
  {
    id: "consulting",
    companySlugs: ["excelencia-ambiental"],
    name: "Consultoria Ambiental",
    description: "Licenciamentos, PGRS, laudos técnicos, outorgas e estudos de impacto.",
    icon: Leaf,
    active: true,
    href: "/budget-calculator/consulting",
    tag: "Ativo",
  },
  {
    id: "waste",
    companySlugs: ["excelencia-ambiental"],
    name: "Transporte de Resíduos",
    description: "Coleta licenciada, logística reversa, destinação final e MTR/CDF.",
    icon: Truck,
    active: true,
    href: "/budget-calculator/waste",
    tag: "Ativo",
  },
  {
    id: "esg",
    companySlugs: ["excelencia-ambiental"],
    name: "ESG & Carbono",
    description: "Relatórios de sustentabilidade, inventário GEE e plano de descarbonização.",
    icon: Award,
    active: true,
    href: "/budget-calculator/esg",
    tag: "Ativo",
  },
];

export default function BudgetCalculatorPage() {
  const { activeCompany } = useCompany();
  const visibleServices = services.filter((s) => s.companySlugs.includes(activeCompany.slug));
  const isExcelencia = activeCompany.slug === "excelencia-ambiental";

  return (
    <div className="flex-1 bg-[#fdfbf7] p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span
                className={`text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider ${
                  isExcelencia
                    ? "bg-[#0f3d2e] text-emerald-300"
                    : "bg-[#0a192f] text-[#d4a373]"
                }`}
              >
                {activeCompany.name}
              </span>
            </div>
            <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Calculadora de Orçamentos</h1>
            <p className="text-slate-500 font-medium text-sm mt-1">
              Serviços disponíveis para <strong>{activeCompany.name}</strong>. Troque a empresa no topo do sistema para acessar os demais serviços.
            </p>
          </div>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleServices.map((svc) => {
            const Icon = svc.icon;
            const CardWrapper = svc.active ? Link : "div";

            return (
              <CardWrapper
                key={svc.id}
                href={svc.href}
                className={`relative flex flex-col p-6 rounded-2xl border transition-all duration-300 ${
                  svc.active
                    ? "bg-white border-slate-200 hover:border-[#d4a373] hover:shadow-xl hover:shadow-[#0a192f]/5 hover:-translate-y-1 cursor-pointer group"
                    : "bg-slate-50/50 border-slate-100 opacity-70 cursor-not-allowed"
                }`}
              >
                {/* Header Tag */}
                <span
                  className={`absolute top-4 right-4 text-2xs font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                    svc.active
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                      : "bg-slate-150 text-slate-500 border border-slate-200"
                  }`}
                >
                  {svc.tag}
                </span>

                {/* Icon Container */}
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center mb-6 transition-all duration-300 ${
                    svc.active
                      ? "bg-[#0a192f]/5 text-[#0a192f] group-hover:bg-[#0a192f] group-hover:text-[#d4a373]"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <Icon size={24} />
                </div>

                {/* Content */}
                <h3
                  className={`font-black text-lg transition-colors ${
                    svc.active ? "text-[#0a192f] group-hover:text-[#0a192f]" : "text-slate-500"
                  }`}
                >
                  {svc.name}
                </h3>
                <p className="text-slate-400 text-xs font-medium mt-2 leading-relaxed flex-1">
                  {svc.description}
                </p>

                {/* Footer Action */}
                {svc.active && (
                  <div className="mt-6 flex items-center gap-1 text-xs font-bold text-[#d4a373] group-hover:text-[#0a192f] transition-colors">
                    <span>Acessar calculadora</span>
                    <span className="transition-transform group-hover:translate-x-1">→</span>
                  </div>
                )}
              </CardWrapper>
            );
          })}
        </div>
      </div>
    </div>
  );
}
