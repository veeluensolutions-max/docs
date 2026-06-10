export interface DocumentTemplate {
  title: string;
  presentation: string;
  technicalScope: string;
  activities: string[];
  observations: string;
  commercialRecommendations: string;
  items?: any[];
}

export const documentTemplates: Record<string, DocumentTemplate> = {
  "Gestão e Consultoria de ETE": {
    title: "Gestão e Consultoria de Estação de Tratamento de Esgoto (ETE)",
    presentation: "Apresentamos nossa proposta de gestão e consultoria especializada para sua Estação de Tratamento de Esgoto, visando eficiência operacional, conformidade normativa e sustentabilidade ambiental.",
    technicalScope: "Diagnóstico operacional, planejamento de manutenção preventiva e corretiva, otimização de processos, treinamento de equipe, suporte regulatório e elaboração de relatórios de desempenho.",
    activities: [
      "Levantamento de dados operacionais e históricos",
      "Análise de indicadores de desempenho (KPI)",
      "Desenvolvimento de plano de manutenção preventiva",
      "Revisão de procedimentos operacionais",
      "Capacitação da equipe de operação",
      "Acompanhamento de auditorias ambientais",
      "Elaboração de relatórios mensais de performance"
    ],
    observations: "Os valores apresentados são estimativas iniciais e poderão ser ajustados após a definição detalhada do escopo com o cliente.",
    commercialRecommendations: "Sugere‑se contrato de prestação de serviços anual com revisões semestrais, possibilitando ajustes de escopo e preços conforme evolução da ETE."
  },
  "Diagnóstico Ambiental": {
    title: "Diagnóstico Ambiental",
    presentation: "Nossa equipe oferece um diagnóstico ambiental completo, identificando oportunidades e riscos associados às atividades da sua organização.",
    technicalScope: "Inventário de fontes emissoras, avaliação de impactos, análise de conformidade com legislações, e proposição de medidas mitigadoras.",
    activities: [
      "Coleta de dados de campo e revisão documental",
      "Mapeamento de fontes de poluição",
      "Avaliação de impactos potenciais",
      "Análise de conformidade legal (Licenças, NRs, etc.)",
      "Elaboração de relatório com recomendações de mitigação"
    ],
    observations: "Caso haja necessidade de estudos complementares (e.g., estudo de fauna/flora), estes serão cotados à parte.",
    commercialRecommendations: "Recomenda‑se a contratação de um pacote de monitoramento trimestral pós‑diagnóstico para acompanhamento das medidas implementadas."
  },
  "Energia Solar": {
    title: "Projeto de Energia Solar Fotovoltaica",
    presentation: "A presente proposta tem como objetivo apresentar uma solução fotovoltaica dimensionada para reduzir os custos de energia elétrica do cliente, utilizando geração solar conectada à rede da concessionária. O sistema será definido conforme análise de consumo, disponibilidade física da área, condições elétricas existentes e viabilidade técnica de homologação.",
    technicalScope: "Fornecimento de módulos fotovoltaicos, inversor on-grid, estruturas de fixação, cabeamento, conectores e acessórios elétricos. Elaboração do projeto elétrico, memorial descritivo, diagrama unifilar e homologação completa junto à concessionária de energia local.",
    activities: [
      "Visita técnica para levantamento de área e análise do padrão de entrada",
      "Projeto técnico de engenharia (memorial descritivo e diagrama unifilar)",
      "Processo de homologação documental junto à concessionária",
      "Instalação mecânica da estrutura e fixação dos módulos fotovoltaicos",
      "Montagem da infraestrutura elétrica, cabeamento e proteção (Stringbox)",
      "Comissionamento do sistema com testes e ativação do monitoramento",
      "Vistoria final e acompanhamento da troca do medidor bidirecional"
    ],
    observations: "A visualização apresentada é demonstrativa. O layout final poderá ser ajustado após a visita técnica, análise estrutural simplificada, conferência de medidas e validação elétrica. Eventuais adequações não previstas no padrão de entrada, quadro geral, aterramento, estrutura civil ou reforços elétricos devem ser orçadas separadamente. Itens não inclusos: reforma de telhado, reforço estrutural, impermeabilização, obras civis gerais, aluguel de andaimes ou elevadores especiais.",
    commercialRecommendations: "Validade da proposta: 10 dias corridos. Forma de pagamento: 40% de entrada na aprovação, 40% na entrega dos materiais e 20% na conclusão da instalação. Prazo estimado de instalação: 30 dias úteis após liberação técnica e entrega dos equipamentos.",
    items: [
      { description: "Módulo fotovoltaico de alta eficiência 550Wp", quantity: 12, unit: "Un.", unitValue: 600, total: 7200 },
      { description: "Inversor solar on-grid homologado com monitoramento Wi-Fi", quantity: 1, unit: "Un.", unitValue: 4500, total: 4500 },
      { description: "Estrutura de fixação completa para telhado", quantity: 1, unit: "kit", unitValue: 1500, total: 1500 },
      { description: "Cabos solares CC, conectores MC4 e acessórios de conexão", quantity: 1, unit: "kit", unitValue: 800, total: 800 },
      { description: "String box solar com DPS, disjuntor e proteção CC", quantity: 1, unit: "kit", unitValue: 1200, total: 1200 },
      { description: "Quadro de distribuição CA, eletrodutos, infraestrutura e aterramento", quantity: 1, unit: "kit", unitValue: 1000, total: 1000 },
      { description: "Projeto técnico, memorial, diagrama e homologação junto à concessionária", quantity: 1, unit: "Serv.", unitValue: 2000, total: 2000 },
      { description: "Serviço de instalação mecânica, elétrica e comissionamento", quantity: 1, unit: "Serv.", unitValue: 3500, total: 3500 }
    ]
  },
  "ESG e Sustentabilidade": {
    title: "Consultoria ESG e Sustentabilidade",
    presentation: "Desenvolvemos uma abordagem integrada para fortalecer a governança, responsabilidade social e práticas ambientais da sua organização.",
    technicalScope: "Mapeamento de práticas atuais, definição de metas ESG, implementação de indicadores de performance e relatórios de sustentabilidade.",
    activities: [
      "Avaliação de políticas e práticas existentes",
      "Identificação de gaps em relação a padrões ESG (GRI, SASB, etc.)",
      "Definição de metas estratégicas de sustentabilidade",
      "Desenvolvimento de indicadores (KPIs) ESG",
      "Elaboração de relatório de sustentabilidade anual",
      "Treinamento e engajamento de stakeholders"
    ],
    observations: "A proposta considera a realidade setorial da empresa; adaptações podem ser necessárias conforme a maturidade ESG.",
    commercialRecommendations: "Recomendamos plano de acompanhamento semestral para revisão de metas e atualização de indicadores."
  },
  "NR-13": {
    title: "Laudo e Conformidade NR‑13 – Caldeiras e Vasos",
    presentation: "Oferecemos serviços completos de avaliação e adequação de caldeiras e vasos conforme a Norma Regulamentadora NR‑13, garantindo segurança e conformidade legal.",
    technicalScope: "Inspeção visual, testes não‑destrutivos, avaliação de integridade e emissão de laudo técnico.",
    activities: [
      "Inspeção visual e documentação da caldeira/vaso",
      "Aplicação de ensaios não‑destrutivos (ultrassom, líquido penetrante, etc.)",
      "Análise de histórico de manutenção",
      "Cálculo de vida útil remanescente",
      "Elaboração de relatório de conformidade NR‑13",
      "Recomendações de reparos ou intervenções"
    ],
    observations: "Caso sejam identificados danos críticos, será necessário serviço corretivo adicional fora do escopo.",
    commercialRecommendations: "Sugere‑se contrato de manutenção preventiva anual, incluindo inspeções regulares e atualizações de laudo."
  },
  "Transporte de Resíduos": {
    title: "Serviço de Transporte e Destinação de Resíduos",
    presentation: "Proposta completa para coleta, transporte e destinação final de resíduos de acordo com a legislação vigente e boas práticas ambientais.",
    technicalScope: "Planejamento logístico, classificação de resíduos, coleta, transporte seguro e destinação final certificada.",
    activities: [
      "Classificação e segregação dos resíduos na origem",
      "Definição de rotas e frequência de coleta",
      "Fornecimento de veículos adequados e documentação de transporte",
      "Monitoramento em tempo real da frota",
      "Destinação final em unidades licenciadas",
      "Emissão de relatório de destinação e comprovantes"
    ],
    observations: "Os valores podem variar conforme volume e tipo de resíduos; será feita cotação específica após levantamento.",
    commercialRecommendations: "Recomendamos contrato de prestação de serviço mensal com cláusula de revisão trimestral de tarifas."
  },
  "Aluguel de Caçambas": {
    title: "Aluguel de Caçambas para Resíduos Sólidos",
    presentation: "Oferta de caçambas de diversos tamanhos para coleta de resíduos sólidos, com serviço de entrega, retirada e limpeza.",
    technicalScope: "Fornecimento de caçamba, transporte, manutenção preventiva e gerenciamento de resíduos coletados.",
    activities: [
      "Entrega da caçamba no local especificado",
      "Coleta de resíduos conforme periodicidade acordada",
      "Limpeza e manutenção da caçamba",
      "Monitoramento de nível de preenchimento",
      "Retirada e substituição da caçamba quando necessário",
      "Emissão de relatório de volume coletado"
    ],
    observations: "O custo pode variar conforme tamanho da caçamba e período de locação; detalhes serão definidos em contrato.",
    commercialRecommendations: "Sugere‑se contrato com prazo mínimo de 3 meses, com possibilidade de extensão e renegociação de valores."
  }
};
