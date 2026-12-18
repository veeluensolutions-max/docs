"use client";

import Link from "next/link";
import { Sun, Droplet, Leaf, Truck, ShieldAlert, Award, Thermometer } from "lucide-react";

const services = [
  {
    id: "solar",
    name: "Energia Solar Fotovoltaica",
    description: "Dimensionamento técnico e comercial completo para projetos de energia solar.",
    icon: Sun,
    active: true,
    href: "/budget-calculator/solar",
    tag: "Ativo",
  },
  {
    id: "noise-heat",
    name: "Ruído e Calor (SST)",
    description: "Engenharia de custos, dosimetria (NHO 01), calor IBUTG (NHO 06), cenários logísticos e formação de preço multiempresa.",
    icon: Thermometer,
    active: true,
    href: "/budget-calculator/noise-heat",
    tag: "Ativo",
  },
  {
    id: "ete",
    name: "Gestão de ETE",
    description: "Estações de Tratamento de Efluentes com cálculos químicos e biológicos.",
    icon: Droplet,
    active: false,
    href: "#",
    tag: "Em breve",
  },
  {
    id: "consulting",
    name: "Consultoria Ambiental",
    description: "Licenciamentos, laudos técnicos, estudos de impacto e gestão integrada.",
    icon: Leaf,
    active: false,
    href: "#",
    tag: "Em breve",
  },
  {
    id: "waste",
    name: "Transporte de Resíduos",
    description: "Logística reversa, rotas seguras e conformidade com normas de descarte.",
    icon: Truck,
    active: false,
    href: "#",
    tag: "Em breve",
  },
  {
    id: "nr13",
    name: "NR-13",
    description: "Inspeção de caldeiras, vasos de pressão, tubulações e tanques metálicos.",
    icon: ShieldAlert,
    active: false,
    href: "#",
    tag: "Em breve",
  },
  {
    id: "esg",
    name: "ESG & Carbono",
    description: "Relatórios de sustentabilidade, inventário de emissões e crédito de carbono.",
    icon: Award,
    active: false,
    href: "#",
    tag: "Em breve",
  },
];

export default function BudgetCalculatorPage() {
  return (
    <div className="flex-1 bg-[#fdfbf7] p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Calculadora de Orçamentos</h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            Selecione o módulo de serviço para realizar dimensionamentos e gerar propostas comerciais automáticas.
          </p>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((svc) => {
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
