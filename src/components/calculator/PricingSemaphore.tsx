"use client";

import { CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";

interface PricingSemaphoreProps {
  marginPercent: number | null;
  pv: number;
  label?: string;
}

export function PricingSemaphore({ marginPercent, pv, label }: PricingSemaphoreProps) {
  if (marginPercent === null || !Number.isFinite(marginPercent)) return null;

  const formattedPv = pv.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  if (marginPercent >= 30) {
    return (
      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
        <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs">
          <p className="font-extrabold text-emerald-900">
            🟢 Liberado para Emissão ({marginPercent.toFixed(2)}% de margem)
          </p>
          <p className="text-[11px] text-emerald-800 mt-0.5">
            {label ? `${label} (${formattedPv})` : formattedPv} está dentro da faixa recomendada (≥ 30%). Você pode gerar e enviar a proposta com autonomia.
          </p>
        </div>
      </div>
    );
  }

  if (marginPercent >= 20) {
    return (
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
        <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs">
          <p className="font-extrabold text-amber-900">
            🟡 Faixa de Negociação ({marginPercent.toFixed(2)}% de margem)
          </p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            {label ? `${label} (${formattedPv})` : formattedPv} está entre 20% e 29,9%. Use com cautela apenas para fechar negociações competitivas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5">
      <ShieldAlert size={18} className="text-red-600 shrink-0 mt-0.5" />
      <div className="text-xs">
        <p className="font-extrabold text-red-900">
          🔴 Abaixo do Piso Comercial ({marginPercent.toFixed(2)}% de margem)
        </p>
        <p className="text-[11px] text-red-800 mt-0.5">
          {label ? `${label} (${formattedPv})` : formattedPv} está abaixo de 20% de margem. Revise custos/desconto ou solicite validação da diretoria antes de enviar.
        </p>
      </div>
    </div>
  );
}
