export type DocumentItem = {
  description: string;
  quantity: number;
  unit: string;
  unitValue: number;
  total: number;
};

export type VeeluenDocument = {
  id: string;
  number: string;
  title: string;
  type: "Orçamento" | "Proposta Técnica" | "Relatório";
  service: "ETE" | "Consultoria Ambiental" | "Energia Solar" | "ESG" | "NR-13" | "Resíduos" | "Caçamba";
  date: string;
  // Client
  clientName: string;
  clientContact: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  clientCnpj: string;
  // Content
  objective: string;
  scope: string;
  activities: string[];
  items: DocumentItem[];
  // Commercial
  deadline: string;
  validity: string;
  paymentTerms: string;
  observations: string;
};
