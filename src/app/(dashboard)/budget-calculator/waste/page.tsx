"use client";

import { ServiceCostCalculator } from "@/components/calculator/ServiceCostCalculator";

export default function WasteCalculatorPage() {
  return (
    <ServiceCostCalculator
      config={{
        id: "waste",
        title: "Transporte de Resíduos",
        subtitle: "Coleta, logística reversa, transporte licenciado, destinação final e emissão de MTR/CDF",
        serviceLabel: "Transporte de Resíduos",
        iconName: "truck",
        defaultMarkupPct: 80,
        modalityLabel: "Classe do Resíduo",
        modalityOptions: [
          "Resíduos Classe I (Perigosos)",
          "Resíduos Classe II-A (Não Inertes)",
          "Resíduos Classe II-B (Inertes)",
          "Resíduos de Serviços de Saúde (RSS)",
          "Logística Reversa / Recicláveis",
        ],
        metric1Label: "Volume Estimado (ton ou m³)",
        metric1Default: 10,
        metric2Label: "Coletas / Viagens",
        metric2Default: 2,
        defaultItems: [
          { id: "w1", description: "Frete / Veículo Licenciado com Motorista MOPP", category: "CL", unit: "viagem", quantity: 2, unit_value: 850 },
          { id: "w2", description: "Destinação Final Ambientalmente Adequada (Aterro/Coprocessamento)", category: "CT", unit: "ton", quantity: 10, unit_value: 280 },
          { id: "w3", description: "Emissão de MTR, CDF e Rastreabilidade SINIR", category: "CT", unit: "lote", quantity: 1, unit_value: 250 },
          { id: "w4", description: "Ajudante / Carregamento / EPIs", category: "CT", unit: "dia", quantity: 2, unit_value: 180 },
        ],
        buildObjective: ({ customerName, companyName, modality, metric1, metric2 }) =>
          `Serviço de coleta, transporte licenciado e destinação final ambientalmente adequada de ${modality} (volume estimado de ${metric1} ton/m³ em ${metric2} coleta(s)) para ${customerName}, executado por ${companyName}.`,
        buildScope: ({ modality, metric1, metric2 }) =>
          `Mobilização de veículo licenciado, carregamento seguro, transporte de ${metric1} ton/m³ de ${modality} em ${metric2} viagem(ns), destinação final em receptor licenciado e emissão de MTR e Certificado de Destinação Final (CDF).`,
        defaultActivities: [
          "Coleta programada com veículo licenciado e motorista habilitado",
          "Transporte seguro em conformidade com normas ambientais e ANTT",
          "Destinação final em unidade receptora devidamente licenciada",
          "Emissão de MTR e Certificado de Destinação Final (CDF)",
        ],
        defaultDeadline: "Conforme cronograma acordado (atendimento em até 48h)",
        defaultPaymentTerms: "Faturamento após emissão do CDF com vencimento em 15 dias.",
        defaultObservations: "Eventuais excedentes de peso/volume serão faturados proporcionalmente conforme ticket de balança.",
      }}
    />
  );
}
