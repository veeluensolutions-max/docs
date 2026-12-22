"use client";

import { ServiceCostCalculator } from "@/components/calculator/ServiceCostCalculator";

export default function ConsultingCalculatorPage() {
  return (
    <ServiceCostCalculator
      config={{
        id: "consulting",
        title: "Consultoria Ambiental",
        subtitle: "Licenciamentos (LP, LI, LO), PGRS, Outorgas, Estudos de Impacto e Laudos Técnicos",
        serviceLabel: "Consultoria Ambiental",
        iconName: "leaf",
        defaultMarkupPct: 120,
        modalityLabel: "Tipo de Demanda",
        modalityOptions: [
          "Licenciamento Ambiental (LP / LI / LO)",
          "PGRS / PGRSS (Plano de Gerenciamento de Resíduos)",
          "Outorga de Recursos Hídricos",
          "Assessoria Ambiental Mensal",
          "Estudo de Impacto / Laudo Técnico",
        ],
        metric1Label: "Unidades / Pontos",
        metric1Default: 1,
        metric2Label: "Dias de Campo / Visitas",
        metric2Default: 2,
        defaultItems: [
          { id: "c1", description: "Engenheiro / Consultor Ambiental Sênior", category: "CT", unit: "hora", quantity: 16, unit_value: 150 },
          { id: "c2", description: "Levantamento de Campo e Diagnóstico Técnico", category: "CT", unit: "dia", quantity: 2, unit_value: 450 },
          { id: "c3", description: "Elaboração de Estudos, Plantas e Protocolo no Órgão", category: "CT", unit: "conj", quantity: 1, unit_value: 800 },
          { id: "c4", description: "ART / Responsabilidade Técnica", category: "CT", unit: "un", quantity: 1, unit_value: 250 },
          { id: "c5", description: "Deslocamento / Logística", category: "CL", unit: "verba", quantity: 1, unit_value: 300 },
        ],
        buildObjective: ({ customerName, companyName, modality, metric1 }) =>
          `Prestação de serviços especializados de ${modality} para ${metric1} unidade(s) da empresa ${customerName}, assegurando conformidade legal junto aos órgãos ambientais competentes, executada por ${companyName}.`,
        buildScope: ({ modality, metric2 }) =>
          `Diagnóstico técnico com ${metric2} dia(s) de levantamento em campo, coleta de documentação legal, elaboração técnica completa de ${modality}, emissão de ART e acompanhamento do protocolo junto ao órgão ambiental.`,
        defaultActivities: [
          "Levantamento documental e vistoria técnica presencial",
          "Elaboração de estudos, memoriais e relatórios técnicos",
          "Emissão de ART e protocolo junto ao órgão ambiental competente",
          "Acompanhamento de exigências técnicas até a conclusão",
        ],
        defaultDeadline: "20 dias úteis após entrega da documentação completa",
        defaultPaymentTerms: "50% na aprovação e 50% no protocolo/entrega do estudo.",
        defaultObservations: "Taxas estaduais/municipais de licenciamento e publicações em diário oficial são de responsabilidade do contratante.",
      }}
    />
  );
}
