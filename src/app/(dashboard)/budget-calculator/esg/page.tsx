"use client";

import { ServiceCostCalculator } from "@/components/calculator/ServiceCostCalculator";

export default function EsgCalculatorPage() {
  return (
    <ServiceCostCalculator
      config={{
        id: "esg",
        title: "ESG & Carbono",
        subtitle: "Inventário de Emissões GEE (GHG Protocol), Relatórios de Sustentabilidade e Descarbonização",
        serviceLabel: "ESG & Carbono",
        iconName: "award",
        defaultMarkupPct: 130,
        modalityLabel: "Escopo do Projeto ESG",
        modalityOptions: [
          "Inventário de Emissões GEE (Escopos 1 e 2)",
          "Inventário Completo GEE (Escopos 1, 2 e 3)",
          "Relatório de Sustentabilidade (GRI)",
          "Diagnóstico ESG + Plano de Descarbonização",
          "Compensação e Créditos de Carbono",
        ],
        metric1Label: "Unidades / Filiais",
        metric1Default: 1,
        metric2Label: "Meses de Acompanhamento",
        metric2Default: 3,
        defaultItems: [
          { id: "g1", description: "Consultor ESG / Especialista GHG Protocol", category: "CT", unit: "hora", quantity: 24, unit_value: 180 },
          { id: "g2", description: "Coleta, Auditoria de Dados e Modelagem de Emissões", category: "CT", unit: "unid", quantity: 1, unit_value: 1600 },
          { id: "g3", description: "Relatório Executivo ESG & Plano de Metas", category: "CT", unit: "doc", quantity: 1, unit_value: 1200 },
          { id: "g4", description: "Reuniões / Apresentação à Diretoria", category: "CL", unit: "verba", quantity: 1, unit_value: 300 },
        ],
        buildObjective: ({ customerName, companyName, modality, metric1 }) =>
          `Desenvolvimento de ${modality} para ${metric1} unidade(s) da empresa ${customerName}, alinhado às melhores práticas internacionais (GHG Protocol / GRI), conduzido por ${companyName}.`,
        buildScope: ({ modality, metric2 }) =>
          `Levantamento e validação de dados operacionais, cálculo de emissões de gases de efeito estufa, estruturação de indicadores de sustentabilidade e entrega do ${modality} com ${metric2} mês(es) de acompanhamento técnico.`,
        defaultActivities: [
          "Mapeamento de fontes de emissão e definição de limites organizacionais",
          "Cálculo e consolidação do Inventário GEE conforme GHG Protocol",
          "Estruturação de indicadores ambientais, sociais e de governança (ESG)",
          "Entrega de relatório executivo e plano de ação de redução/compensação",
        ],
        defaultDeadline: "30 dias úteis após disponibilização da base de dados",
        defaultPaymentTerms: "40% na aprovação, 30% na entrega preliminar e 30% na entrega final.",
        defaultObservations: "A aquisição de créditos de carbono certificados, quando optada, será cotada separadamente conforme volume apurado.",
      }}
    />
  );
}
