"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, Plus, Trash2, FileText, Users, DollarSign, 
  Settings, ShieldCheck, Image as ImageIcon, Sparkles,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize, Eye,
  Building2, Calendar, ClipboardList, CheckCircle, Copy, AlertCircle
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { numberToWordsBRL } from "@/lib/extenso";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const steps = [
  { id: 1, label: "Empresa", icon: Building2 },
  { id: 2, label: "Cliente", icon: Users },
  { id: 3, label: "Dimensionamento", icon: Settings },
  { id: 4, label: "Equipamentos", icon: ClipboardList },
  { id: 5, label: "Comercial", icon: DollarSign },
  { id: 6, label: "Prazos & Garantias", icon: ShieldCheck },
  { id: 7, label: "Identidade & Imagens", icon: ImageIcon },
  { id: 8, label: "Finalização", icon: Sparkles }
];

const initialEquipment = [
  { quantity: 10, category: "Módulo fotovoltaico", name: "Módulo Solar 620W", brand: "Ronma", model: "620W", power: "620W", specification: "Monocristalino", unit: "Un.", warranty: "30 anos", performanceWarranty: "30 anos", manufacturingWarranty: "15 anos", description: "Painéis de alta eficiência", imageUrl: "", unitPrice: 600, totalPrice: 6000, showPrice: false },
  { quantity: 1, category: "Inversor", name: "Inversor FoxESS 5K", brand: "FoxESS", model: "5K", power: "5kW", specification: "Monofásico Wi-Fi", unit: "Un.", warranty: "25 anos", performanceWarranty: "25 anos", manufacturingWarranty: "10 anos", description: "Inversor de alta performance", imageUrl: "", unitPrice: 4500, totalPrice: 4500, showPrice: false },
  { quantity: 2, category: "Cabo solar", name: "Cabo Solar Vermelho 6mm²", brand: "Cobrecom", model: "6mm²", power: "-", specification: "25 metros", unit: "bobina", warranty: "25 anos", performanceWarranty: "-", manufacturingWarranty: "-", description: "Cabo de cobre estanhado", imageUrl: "", unitPrice: 200, totalPrice: 400, showPrice: false },
  { quantity: 2, category: "Cabo solar", name: "Cabo Solar Preto 6mm²", brand: "Cobrecom", model: "6mm²", power: "-", specification: "25 metros", unit: "bobina", warranty: "25 anos", performanceWarranty: "-", manufacturingWarranty: "-", description: "Cabo de cobre estanhado", imageUrl: "", unitPrice: 200, totalPrice: 400, showPrice: false },
  { quantity: 4, category: "Estrutura metálica", name: "Estrutura de Fixação para Telhado", brand: "Romagnole", model: "Perfil Alumínio", power: "-", specification: "Kits de fixação", unit: "kit", warranty: "12 anos", performanceWarranty: "-", manufacturingWarranty: "-", description: "Fixadores metálicos resistentes", imageUrl: "", unitPrice: 300, totalPrice: 1200, showPrice: false },
  { quantity: 1, category: "String box", name: "String Box CA com Disjuntor & DPS", brand: "Siemens/Clamper", model: "CC/CA", power: "-", specification: "Quadro de Proteção", unit: "kit", warranty: "5 anos", performanceWarranty: "-", manufacturingWarranty: "-", description: "Proteção contra surtos elétricos", imageUrl: "", unitPrice: 800, totalPrice: 800, showPrice: false }
];

function NewSolarProposalPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams?.get("edit");

  const [step, setStep] = useState<Step>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [clients, setClients] = useState<any[]>([]);
  const [showNewClientForm, setShowNewClientForm] = useState(false);

  useEffect(() => {
    if (!editId) return;
    async function loadDocumentForEdit() {
      try {
        const item = await apiFetch<any>(`/v1/documents/${editId}`);
        const parsed = JSON.parse(item.content);
        if (parsed.details) {
          const det = parsed.details;
          if (det.proposal) setProposal(prev => ({ ...prev, ...det.proposal }));
          if (det.company) setCompany(prev => ({ ...prev, ...det.company }));
          if (det.client) setClient(prev => ({ ...prev, ...det.client }));
          if (det.solarSystem) setSolarSystem(prev => ({ ...prev, ...det.solarSystem }));
          if (det.equipment) setEquipment(det.equipment || []);
          if (det.commercial) setCommercial(prev => ({ ...prev, ...det.commercial }));
          if (det.deadlines) setDeadlines(prev => ({ ...prev, ...det.deadlines }));
          if (det.warranties) setWarranties(prev => ({ ...prev, ...det.warranties }));
          if (det.assets) setAssets(prev => ({ ...prev, ...det.assets }));
          if (det.customTexts) setCustomTexts(prev => ({ ...prev, ...det.customTexts }));
        }
      } catch (err) {
        console.error("Error loading document for edit", err);
      }
    }
    loadDocumentForEdit();
  }, [editId]);
  
  // Preview configuration
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [previewZoom, setPreviewZoom] = useState<number>(0.65);
  const [viewAllPreview, setViewAllPreview] = useState<boolean>(false);
  const [isDigitalMode, setIsDigitalMode] = useState<boolean>(true);

  // New Client creation form state
  const [newClient, setNewClient] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    segment: "Solar"
  });

  // Main Form state
  const [proposal, setProposal] = useState({
    number: "",
    version: 1,
    status: "Rascunho",
    issueDate: new Date().toISOString().split("T")[0],
    expirationDate: "",
    validUntilLastBusinessDay: true,
    validityDays: 10,
    responsibleUser: "",
    internalNotes: "",
    externalNotes: ""
  });

  const [company, setCompany] = useState({
    legalName: "",
    tradeName: "",
    cnpj: "",
    address: "",
    city: "",
    state: "",
    phone: "",
    phoneCommercial: "",
    whatsapp: "",
    email: "",
    instagram: "",
    website: "",
    responsibleName: "",
    responsibleRole: "",
    logoUrl: "",
    logoSecondaryUrl: "",
    signatureUrl: "",
    pixKey: "",
    bankDetails: "",
    whatsappLink: "",
    socialLink: ""
  });

  const [client, setClient] = useState({
    id: "",
    type: "PJ",
    name: "",
    tradeName: "",
    document: "",
    responsibleName: "",
    phone: "",
    whatsapp: "",
    email: "",
    address: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    zipCode: "",
    consumerUnit: "",
    installationNumber: "",
    utilityCompany: "",
    installationLocation: "",
    notes: ""
  });

  const [solarSystem, setSolarSystem] = useState({
    projectType: "Residencial",
    installationType: "Telhado",
    installedPowerKwp: 6.20,
    monthlyGeneration: 800,
    generationUnit: "kWh/mês",
    averageConsumption: 750,
    estimatedSavings: 650,
    savingsPercentage: 90,
    requiredArea: 45,
    roofType: "Fibrocimento",
    moduleOrientation: "Norte",
    inclination: "15°",
    moduleQuantity: 10,
    modulePowerW: 620,
    inverterQuantity: 1,
    inverterPowerKw: 5,
    connectionType: "Conectado à rede (On-Grid)",
    voltage: "220V",
    notes: ""
  });

  const [equipment, setEquipment] = useState<any[]>(initialEquipment);

  const [commercial, setCommercial] = useState({
    grossValue: 13800,
    discount: 0,
    finalValue: 13800,
    valueInWords: "Treze mil e oitocentos reais",
    paymentMethod: "à vista",
    downPaymentPercentage: 0,
    downPaymentValue: 0,
    installments: 1,
    installmentValue: 13800,
    commercialNotes: ""
  });

  const [deadlines, setDeadlines] = useState({
    projectDeadline: "5 dias úteis",
    deliveryDeadline: "15 dias úteis",
    installationDeadline: "1 a 7 dias úteis",
    approvalDeadline: "10 dias úteis",
    deadlineStartCondition: "assinatura do contrato",
    deadlineUnit: "dias úteis",
    notes: ""
  });

  const [warranties, setWarranties] = useState({
    moduleWarranty: "30 anos",
    inverterWarranty: "25 anos",
    installationWarranty: "2 anos",
    serviceWarranty: "2 anos",
    notes: ""
  });

  const [assets, setAssets] = useState({
    coverImageUrl: "",
    solarDiagramUrl: "",
    qrCodeUrl: "",
    partnerLogos: [] as string[],
    equipmentImages: [] as string[]
  });

  const [customTexts, setCustomTexts] = useState({
    coverTitle: "PROPOSTA DE SISTEMA FOTOVOLTAICO",
    solarHowItWorksTitle: "Como funciona a energia solar",
    servicesTitle: "Cuidamos de tudo para você",
    commercialCallToAction: "Escolha a nossa empresa. Garantia, qualidade e segurança para seu patrimônio.",
    securityTitle: "",
    closingText: "",
    slogan: ""
  });

  const [debouncedCompany, setDebouncedCompany] = useState<any>({});
  const [debouncedClient, setDebouncedClient] = useState<any>({});
  const [debouncedSolarSystem, setDebouncedSolarSystem] = useState<any>({});
  const [debouncedEquipment, setDebouncedEquipment] = useState<any[]>([]);
  const [debouncedCommercial, setDebouncedCommercial] = useState<any>({});
  const [debouncedDeadlines, setDebouncedDeadlines] = useState<any>({});
  const [debouncedWarranties, setDebouncedWarranties] = useState<any>({});
  const [debouncedAssets, setDebouncedAssets] = useState<any>({});
  const [debouncedCustomTexts, setDebouncedCustomTexts] = useState<any>({});
  const [debouncedProposal, setDebouncedProposal] = useState<any>({});

  useEffect(() => {
    if (Object.keys(company || {}).length > 0) setDebouncedCompany(company);
  }, [company]);
  useEffect(() => {
    if (Object.keys(client || {}).length > 0) setDebouncedClient(client);
  }, [client]);
  useEffect(() => {
    if (Object.keys(solarSystem || {}).length > 0) setDebouncedSolarSystem(solarSystem);
  }, [solarSystem]);
  useEffect(() => {
    if ((equipment || []).length > 0) setDebouncedEquipment(equipment);
  }, [equipment]);
  useEffect(() => {
    if (Object.keys(commercial || {}).length > 0) setDebouncedCommercial(commercial);
  }, [commercial]);
  useEffect(() => {
    if (Object.keys(deadlines || {}).length > 0) setDebouncedDeadlines(deadlines);
  }, [deadlines]);
  useEffect(() => {
    if (Object.keys(warranties || {}).length > 0) setDebouncedWarranties(warranties);
  }, [warranties]);
  useEffect(() => {
    if (Object.keys(assets || {}).length > 0) setDebouncedAssets(assets);
  }, [assets]);
  useEffect(() => {
    if (Object.keys(customTexts || {}).length > 0) setDebouncedCustomTexts(customTexts);
  }, [customTexts]);
  useEffect(() => {
    if (Object.keys(proposal || {}).length > 0) setDebouncedProposal(proposal);
  }, [proposal]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedCompany(company);
      setDebouncedClient(client);
      setDebouncedSolarSystem(solarSystem);
      setDebouncedEquipment(equipment);
      setDebouncedCommercial(commercial);
      setDebouncedDeadlines(deadlines);
      setDebouncedWarranties(warranties);
      setDebouncedAssets(assets);
      setDebouncedCustomTexts(customTexts);
      setDebouncedProposal(proposal);
    }, 400);
    return () => clearTimeout(handler);
  }, [company, client, solarSystem, equipment, commercial, deadlines, warranties, assets, customTexts, proposal]);

  // Load clients and global company config
  useEffect(() => {
    async function loadInitial() {
      try {
        const response = await apiFetch<any[]>(`/v1/contacts`);
        setClients(response.map(c => ({
          id: String(c.id),
          contact_id: c.contact_id,
          name: c.name,
          contact_person: c.contact_person,
          email: c.email,
          phone: c.phone || c.contact_id,
        })));
      } catch (err) {
        console.error("Error loading clients", err);
      }

      // Load company profile from localStorage
      if (typeof window !== "undefined") {
        const savedCompany = localStorage.getItem("company_profile");
        if (savedCompany) {
          setCompany(JSON.parse(savedCompany));
        } else {
          // Defaults
          setCompany({
            legalName: "Veeluen Solutions Ltda",
            tradeName: "Veeluen Solutions",
            cnpj: "12.345.678/0001-90",
            address: "Av. Paulista, 1000",
            city: "São Paulo",
            state: "SP",
            phone: "(11) 99999-9999",
            phoneCommercial: "(11) 5555-5555",
            whatsapp: "(11) 99999-9999",
            email: "contato@veeluensolutions.com.br",
            instagram: "@veeluensolutions",
            website: "www.veeluensolutions.com.br",
            responsibleName: "Charles San",
            responsibleRole: "Diretor Técnico",
            logoUrl: "",
            logoSecondaryUrl: "",
            signatureUrl: "",
            pixKey: "financeiro@veeluensolutions.com.br",
            bankDetails: "Banco Itaú - Ag: 0001 C/C: 12345-6",
            whatsappLink: "https://wa.me/5511999999999",
            socialLink: "https://instagram.com/veeluensolutions"
          });
        }

        const username = localStorage.getItem("x-client-id") || "";
        setProposal(p => ({
          ...p,
          responsibleUser: username,
          number: `SOLAR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
        }));
      }
    }
    loadInitial();
  }, []);

  // Recalculate validity date if proposal options change
  useEffect(() => {
    if (proposal.validUntilLastBusinessDay) {
      const today = new Date();
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setProposal(p => ({ ...p, expirationDate: lastDay.toISOString().split("T")[0] }));
    } else if (proposal.validityDays > 0) {
      const today = new Date();
      today.setDate(today.getDate() + Number(proposal.validityDays));
      setProposal(p => ({ ...p, expirationDate: today.toISOString().split("T")[0] }));
    }
  }, [proposal.validityDays, proposal.validUntilLastBusinessDay]);

  // Recalculate commercial final value and extenso
  useEffect(() => {
    const finalVal = Math.max(0, commercial.grossValue - commercial.discount);
    const extenso = numberToWordsBRL(finalVal);
    const instVal = Math.round(finalVal / Math.max(1, commercial.installments) * 100) / 100;
    setCommercial(c => ({
      ...c,
      finalValue: finalVal,
      valueInWords: extenso,
      installmentValue: instVal
    }));
  }, [commercial.grossValue, commercial.discount, commercial.installments]);

  // Client Selection Handler
  const handleClientSelect = (clientId: string) => {
    const selected = clients.find(c => c.id === clientId);
    if (selected) {
      setClient(cl => ({
        ...cl,
        id: selected.id,
        name: selected.name,
        responsibleName: selected.contact_person || "",
        email: selected.email || "",
        phone: selected.phone || "",
        whatsapp: selected.phone || ""
      }));
    }
  };

  // Image to base64 helper
  const handleImageUpload = (key: keyof typeof assets | 'logoUrl' | 'signatureUrl' | 'logoSecondaryUrl', file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (key === 'logoUrl' || key === 'signatureUrl' || key === 'logoSecondaryUrl') {
        setCompany(c => ({ ...c, [key]: reader.result as string }));
      } else {
        setAssets(a => ({ ...a, [key]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  // New Client Submission
  const handleNewClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.name.trim()) return;
    try {
      const response = await apiFetch<any>("/v1/contacts", {
        method: "POST",
        bodyData: {
          contact_id: newClient.phone || `c-${Date.now()}`,
          name: newClient.name,
          email: newClient.email,
          phone: newClient.phone,
          contact_person: newClient.contact_person,
          segment: newClient.segment
        }
      });
      const formatted = {
        id: String(response.id),
        contact_id: response.contact_id,
        name: response.name,
        contact_person: response.contact_person,
        email: response.email,
        phone: response.phone || response.contact_id,
      };
      setClients(prev => [...prev, formatted]);
      setClient(cl => ({
        ...cl,
        id: formatted.id,
        name: formatted.name,
        responsibleName: formatted.contact_person,
        email: formatted.email,
        phone: formatted.phone,
        whatsapp: formatted.phone
      }));
      setShowNewClientForm(false);
      setNewClient({ name: "", contact_person: "", email: "", phone: "", segment: "Solar" });
      alert("Cliente cadastrado com sucesso!");
    } catch (err: any) {
      alert(err.message || "Erro ao cadastrar cliente no servidor.");
    }
  };

  // Equipment table helpers
  const handleAddEquipment = () => {
    setEquipment(p => [...p, {
      quantity: 1,
      category: "Outros",
      name: "",
      brand: "",
      model: "",
      power: "",
      specification: "",
      unit: "Un.",
      warranty: "1 ano",
      performanceWarranty: "-",
      manufacturingWarranty: "-",
      description: "",
      imageUrl: "",
      unitPrice: 0,
      totalPrice: 0,
      showPrice: false
    }]);
  };

  const handleUpdateEquipment = (idx: number, key: string, val: any) => {
    setEquipment(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [key]: val };
      updated.totalPrice = Number(updated.quantity) * Number(updated.unitPrice);
      return updated;
    }));
  };

  const handleDuplicateEquipment = (idx: number) => {
    setEquipment(prev => {
      const list = [...prev];
      const copied = { ...list[idx] };
      list.splice(idx + 1, 0, copied);
      return list;
    });
  };

  const handleRemoveEquipment = (idx: number) => {
    setEquipment(prev => prev.filter((_, i) => i !== idx));
  };

  // Save standard company profile to localStorage
  const handleSaveCompanyDefault = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("company_profile", JSON.stringify(company));
      alert("Configurações da empresa salvas como padrão!");
    }
  };

  // Validate Solar Form
  const validateForm = (): boolean => {
    if (!client.name.trim()) {
      alert("Por favor, preencha o nome do cliente.");
      setStep(2);
      return false;
    }
    if (!solarSystem.monthlyGeneration || Number(solarSystem.monthlyGeneration) <= 0) {
      alert("Por favor, preencha a geração mensal estimada.");
      setStep(3);
      return false;
    }
    if (!solarSystem.installedPowerKwp || Number(solarSystem.installedPowerKwp) <= 0) {
      alert("Por favor, preencha a potência instalada.");
      setStep(3);
      return false;
    }
    if (equipment.length === 0) {
      alert("Adicione pelo menos um equipamento na proposta.");
      setStep(4);
      return false;
    }
    if (!commercial.finalValue || Number(commercial.finalValue) <= 0) {
      alert("O valor final do investimento deve ser maior que zero.");
      setStep(5);
      return false;
    }
    return true;
  };

  // Submit New Proposal
  const handleSubmit = async () => {
    if (!validateForm()) return;
    setIsSaving(true);
    setError("");

    const documentData = {
      title: `Proposta Usina Solar - ${client.name}`,
      client: client.name,
      type: "Proposta",
      service: "Energia Solar / Usina Fotovoltaica",
      value: commercial.finalValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      date: new Date(proposal.issueDate).toLocaleDateString("pt-BR"),
      status: proposal.status,
      number: proposal.number,
      expirationDate: proposal.expirationDate,
      company: company,
      details: {
        proposal,
        company,
        client,
        solarSystem,
        equipment,
        commercial,
        deadlines,
        warranties,
        assets,
        customTexts
      }
    };

    try {
      const url = editId ? `/v1/documents/${editId}` : "/v1/documents";
      const method = editId ? "PUT" : "POST";

      await apiFetch(url, {
        method: method,
        bodyData: {
          title: documentData.title,
          content: JSON.stringify(documentData),
          status: proposal.status
        }
      });
      
      // Localstorage fallback
      const stored = typeof window !== 'undefined' ? localStorage.getItem('documents') : null;
      let docs = stored ? JSON.parse(stored) : [];
      if (editId) {
        docs = docs.map((d: any) => d.id === editId ? { ...documentData, id: editId } : d);
      } else {
        docs.push({
          ...documentData,
          id: Date.now().toString()
        });
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('documents', JSON.stringify(docs));
      }

      alert(editId ? "Proposta solar atualizada com sucesso!" : "Proposta solar gerada e salva com sucesso!");
      router.push(`/documents/${editId || ""}`);
    } catch (err: any) {
      setError(err.message || "Erro ao salvar a proposta solar no servidor.");
      setIsSaving(false);
    }
  };

  const fieldCls = "w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white text-slate-700";
  const labelCls = "text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1";
  const sectionCls = "bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-6 space-y-4";

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-screen pb-12 animate-in fade-in duration-300">
      
      {/* LEFT COLUMN: Steps Form */}
      <div className="w-full lg:w-1/2 flex flex-col space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/documents" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-[#0a192f] tracking-tight">Nova Proposta Solar</h1>
            <p className="text-xs text-slate-500 font-semibold">Usina Solar / Sistema Fotovoltaico</p>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Horizontal Steps Stepper */}
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs overflow-x-auto flex items-center gap-2 scrollbar-none">
          {steps.map((s, idx) => {
            const Icon = s.icon;
            const isCurrent = step === s.id;
            const isCompleted = step > s.id;
            return (
              <div key={s.id} className="flex items-center shrink-0">
                <button
                  onClick={() => setStep(s.id as Step)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${isCurrent ? "bg-[#0a192f] text-[#d4a373]" : isCompleted ? "bg-emerald-50 text-emerald-700" : "text-slate-400 hover:text-slate-600"}`}
                >
                  <Icon size={12} />
                  <span>{s.label}</span>
                </button>
                {idx < steps.length - 1 && <div className="h-0.5 w-4 bg-slate-200 mx-1" />}
              </div>
            );
          })}
        </div>

        {/* STEP 1: DADOS DA EMPRESA */}
        {step === 1 && (
          <div className={sectionCls}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <Building2 size={16} className="text-[#b07d3b]" />
                Dados da Empresa (Emissor)
              </h2>
              <button 
                type="button" 
                onClick={handleSaveCompanyDefault}
                className="text-[10px] font-black text-[#b07d3b] hover:underline"
              >
                Salvar como Padrão
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Razão Social</label>
                <input value={company.legalName} onChange={e => setCompany({...company, legalName: e.target.value})} className={fieldCls} placeholder="Razão Social" />
              </div>
              <div>
                <label className={labelCls}>Nome Fantasia</label>
                <input value={company.tradeName} onChange={e => setCompany({...company, tradeName: e.target.value})} className={fieldCls} placeholder="Nome Fantasia" />
              </div>
              <div>
                <label className={labelCls}>CNPJ</label>
                <input value={company.cnpj} onChange={e => setCompany({...company, cnpj: e.target.value})} className={fieldCls} placeholder="00.000.000/0000-00" />
              </div>
              <div>
                <label className={labelCls}>Telefone Comercial</label>
                <input value={company.phoneCommercial} onChange={e => setCompany({...company, phoneCommercial: e.target.value})} className={fieldCls} placeholder="(00) 0000-0000" />
              </div>
              <div>
                <label className={labelCls}>Telefone Celular / WhatsApp</label>
                <input value={company.whatsapp} onChange={e => setCompany({...company, whatsapp: e.target.value})} className={fieldCls} placeholder="(00) 00000-0000" />
              </div>
              <div>
                <label className={labelCls}>E-mail de Contato</label>
                <input value={company.email} onChange={e => setCompany({...company, email: e.target.value})} className={fieldCls} placeholder="exemplo@empresa.com" />
              </div>
              <div>
                <label className={labelCls}>Endereço Completo</label>
                <input value={company.address} onChange={e => setCompany({...company, address: e.target.value})} className={fieldCls} placeholder="Rua, Número, Bairro" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Cidade</label>
                  <input value={company.city} onChange={e => setCompany({...company, city: e.target.value})} className={fieldCls} placeholder="Cidade" />
                </div>
                <div>
                  <label className={labelCls}>UF</label>
                  <input value={company.state} onChange={e => setCompany({...company, state: e.target.value})} className={fieldCls} placeholder="UF" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Chave Pix</label>
                <input value={company.pixKey} onChange={e => setCompany({...company, pixKey: e.target.value})} className={fieldCls} placeholder="Chave Pix para pagamentos" />
              </div>
              <div>
                <label className={labelCls}>Dados Bancários</label>
                <input value={company.bankDetails} onChange={e => setCompany({...company, bankDetails: e.target.value})} className={fieldCls} placeholder="Banco, Ag, C/C" />
              </div>
              <div>
                <label className={labelCls}>Nome do Responsável Técnico</label>
                <input value={company.responsibleName} onChange={e => setCompany({...company, responsibleName: e.target.value})} className={fieldCls} placeholder="Engenheiro Responsável" />
              </div>
              <div>
                <label className={labelCls}>Cargo / Registro</label>
                <input value={company.responsibleRole} onChange={e => setCompany({...company, responsibleRole: e.target.value})} className={fieldCls} placeholder="Cargo / CREA" />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: DADOS DO CLIENTE */}
        {step === 2 && (
          <div className={sectionCls}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <Users size={16} className="text-[#b07d3b]" />
                Dados do Cliente
              </h2>
              <button 
                type="button" 
                onClick={() => setShowNewClientForm(!showNewClientForm)}
                className="text-[10px] font-black text-[#b07d3b] hover:underline"
              >
                {showNewClientForm ? "Selecionar Cliente" : "+ Novo Cliente"}
              </button>
            </div>

            {showNewClientForm ? (
              <form onSubmit={handleNewClientSubmit} className="space-y-4 bg-slate-55/40 p-4 rounded-xl border border-slate-100">
                <h3 className="text-xs font-black text-[#0a192f] uppercase tracking-wider">Novo Cliente Rápido</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className={labelCls}>Nome / Razão Social *</label>
                    <input required value={newClient.name} onChange={e => setNewClient({...newClient, name: e.target.value})} className={fieldCls} placeholder="Nome do Cliente" />
                  </div>
                  <div>
                    <label className={labelCls}>Pessoa de Contato</label>
                    <input value={newClient.contact_person} onChange={e => setNewClient({...newClient, contact_person: e.target.value})} className={fieldCls} placeholder="A/C principal" />
                  </div>
                  <div>
                    <label className={labelCls}>WhatsApp / Telefone</label>
                    <input value={newClient.phone} onChange={e => setNewClient({...newClient, phone: e.target.value})} className={fieldCls} placeholder="Apenas números com DDD" />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>E-mail</label>
                    <input type="email" value={newClient.email} onChange={e => setNewClient({...newClient, email: e.target.value})} className={fieldCls} placeholder="contato@cliente.com" />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowNewClientForm(false)} className="px-3 py-1.5 border border-slate-200 text-slate-500 rounded-lg text-[10px] font-bold">Cancelar</button>
                  <button type="submit" className="px-4 py-1.5 bg-[#0a192f] text-[#d4a373] rounded-lg text-[10px] font-bold">Cadastrar e Usar</button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className={labelCls}>Selecione da Base de Contatos</label>
                  <select value={client.id} onChange={e => handleClientSelect(e.target.value)} className={fieldCls}>
                    <option value="">Selecione o Cliente...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                
                <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3">
                  <div>
                    <label className={labelCls}>Nome / Razão Social *</label>
                    <input value={client.name} onChange={e => setClient({...client, name: e.target.value})} className={fieldCls} placeholder="Nome do Cliente" />
                  </div>
                  <div>
                    <label className={labelCls}>CPF ou CNPJ</label>
                    <input value={client.document} onChange={e => setClient({...client, document: e.target.value})} className={fieldCls} placeholder="CPF / CNPJ" />
                  </div>
                  <div>
                    <label className={labelCls}>Pessoa de Contato</label>
                    <input value={client.responsibleName} onChange={e => setClient({...client, responsibleName: e.target.value})} className={fieldCls} placeholder="Responsável no local" />
                  </div>
                  <div>
                    <label className={labelCls}>Telefone / WhatsApp</label>
                    <input value={client.phone} onChange={e => setClient({...client, phone: e.target.value})} className={fieldCls} placeholder="WhatsApp" />
                  </div>
                  <div>
                    <label className={labelCls}>E-mail</label>
                    <input type="email" value={client.email} onChange={e => setClient({...client, email: e.target.value})} className={fieldCls} placeholder="email@cliente.com" />
                  </div>
                  <div>
                    <label className={labelCls}>Endereço Completo</label>
                    <input value={client.address} onChange={e => setClient({...client, address: e.target.value})} className={fieldCls} placeholder="Rua, Número" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Cidade</label>
                      <input value={client.city} onChange={e => setClient({...client, city: e.target.value})} className={fieldCls} placeholder="Cidade" />
                    </div>
                    <div>
                      <label className={labelCls}>UF</label>
                      <input value={client.state} onChange={e => setClient({...client, state: e.target.value})} className={fieldCls} placeholder="UF" />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>CEP</label>
                    <input value={client.zipCode} onChange={e => setClient({...client, zipCode: e.target.value})} className={fieldCls} placeholder="00000-000" />
                  </div>
                  <div>
                    <label className={labelCls}>Concessionária de Energia</label>
                    <input value={client.utilityCompany} onChange={e => setClient({...client, utilityCompany: e.target.value})} className={fieldCls} placeholder="Ex: Celpe, Neoenergia" />
                  </div>
                  <div>
                    <label className={labelCls}>Unidade Consumidora / Instalação</label>
                    <input value={client.consumerUnit} onChange={e => setClient({...client, consumerUnit: e.target.value})} className={fieldCls} placeholder="Código UC" />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: DADOS DO SISTEMA SOLAR */}
        {step === 3 && (
          <div className={sectionCls}>
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <Settings size={16} className="text-[#b07d3b]" />
                Dimensionamento do Sistema
              </h2>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Tipo de Projeto</label>
                <select value={solarSystem.projectType} onChange={e => setSolarSystem({...solarSystem, projectType: e.target.value})} className={fieldCls}>
                  <option>Residencial</option>
                  <option>Comercial</option>
                  <option>Industrial</option>
                  <option>Rural</option>
                  <option>Condomínio</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Local da Instalação</label>
                <select value={solarSystem.installationType} onChange={e => setSolarSystem({...solarSystem, installationType: e.target.value})} className={fieldCls}>
                  <option>Telhado Metal</option>
                  <option>Telhado Fibrocimento</option>
                  <option>Telhado Cerâmico</option>
                  <option>Laje</option>
                  <option>Solo (Usina)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Potência Instalada (kWp) *</label>
                <input type="number" step="0.01" value={solarSystem.installedPowerKwp} onChange={e => setSolarSystem({...solarSystem, installedPowerKwp: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Geração Mensal *</label>
                  <input type="number" value={solarSystem.monthlyGeneration} onChange={e => setSolarSystem({...solarSystem, monthlyGeneration: Number(e.target.value)})} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Unidade</label>
                  <input value={solarSystem.generationUnit} onChange={e => setSolarSystem({...solarSystem, generationUnit: e.target.value})} className={fieldCls} placeholder="kWh/mês" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Consumo Médio (kWh)</label>
                <input type="number" value={solarSystem.averageConsumption} onChange={e => setSolarSystem({...solarSystem, averageConsumption: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Economia Média Mensal (R$)</label>
                <input type="number" value={solarSystem.estimatedSavings} onChange={e => setSolarSystem({...solarSystem, estimatedSavings: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Área Estimada Necessária (m²)</label>
                <input type="number" value={solarSystem.requiredArea} onChange={e => setSolarSystem({...solarSystem, requiredArea: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Orientação dos Módulos</label>
                <input value={solarSystem.moduleOrientation} onChange={e => setSolarSystem({...solarSystem, moduleOrientation: e.target.value})} className={fieldCls} placeholder="Ex: Norte, Nordeste" />
              </div>
              <div>
                <label className={labelCls}>Quantidade de Módulos</label>
                <input type="number" value={solarSystem.moduleQuantity} onChange={e => setSolarSystem({...solarSystem, moduleQuantity: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Potência Unitária Módulos (W)</label>
                <input type="number" value={solarSystem.modulePowerW} onChange={e => setSolarSystem({...solarSystem, modulePowerW: Number(e.target.value)})} className={fieldCls} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: EQUIPAMENTOS */}
        {step === 4 && (
          <div className={sectionCls}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <ClipboardList size={16} className="text-[#b07d3b]" />
                Lista de Equipamentos
              </h2>
              <button 
                type="button" 
                onClick={handleAddEquipment}
                className="flex items-center gap-1 px-3 py-1 bg-[#0a192f] text-[#d4a373] rounded-lg text-[10px] font-black"
              >
                + Adicionar Item
              </button>
            </div>
            
            <div className="overflow-x-auto max-h-[350px]">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400">
                    <th className="py-2 pr-1 w-10">Qtd</th>
                    <th className="py-2 px-1">Equipamento</th>
                    <th className="py-2 px-1">Marca</th>
                    <th className="py-2 px-1">Garantia</th>
                    <th className="py-2 pl-1 text-center w-16">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {equipment.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-1.5 pr-1">
                        <input type="number" min={1} value={item.quantity} onChange={e => handleUpdateEquipment(idx, "quantity", Number(e.target.value))} className="w-full px-1 py-1 border border-slate-200 rounded-md text-center text-xs font-bold" />
                      </td>
                      <td className="py-1.5 px-1">
                        <input value={item.name} onChange={e => handleUpdateEquipment(idx, "name", e.target.value)} className="w-full px-1.5 py-1 border border-slate-200 rounded-md text-xs" placeholder="Ex: Módulo Ronma 620W" />
                      </td>
                      <td className="py-1.5 px-1">
                        <input value={item.brand} onChange={e => handleUpdateEquipment(idx, "brand", e.target.value)} className="w-full px-1.5 py-1 border border-slate-200 rounded-md text-xs w-20" placeholder="Marca" />
                      </td>
                      <td className="py-1.5 px-1">
                        <input value={item.warranty} onChange={e => handleUpdateEquipment(idx, "warranty", e.target.value)} className="w-full px-1.5 py-1 border border-slate-200 rounded-md text-xs w-20" placeholder="Ex: 30 anos" />
                      </td>
                      <td className="py-1.5 pl-1 flex items-center justify-center gap-1.5">
                        <button type="button" onClick={() => handleDuplicateEquipment(idx)} className="text-[10px] text-slate-400 hover:text-slate-600 font-bold" title="Duplicar">Copy</button>
                        <button type="button" onClick={() => handleRemoveEquipment(idx)} className="text-red-400 hover:text-red-600 transition-colors" title="Remover"><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STEP 5: CONDIÇÕES COMERCIAIS */}
        {step === 5 && (
          <div className={sectionCls}>
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <DollarSign size={16} className="text-[#b07d3b]" />
                Condições Comerciais
              </h2>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Valor Bruto (R$)</label>
                <input type="number" value={commercial.grossValue} onChange={e => setCommercial({...commercial, grossValue: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Desconto Aplicado (R$)</label>
                <input type="number" value={commercial.discount} onChange={e => setCommercial({...commercial, discount: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div className="bg-slate-100 p-3 rounded-xl col-span-2 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Valor do Investimento</span>
                  <p className="text-lg font-black text-slate-800">
                    {commercial.finalValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Extenso</span>
                  <span className="text-[10px] font-bold text-slate-550 block max-w-xs truncate">{commercial.valueInWords}</span>
                </div>
              </div>
              <div>
                <label className={labelCls}>Forma de Pagamento</label>
                <input value={commercial.paymentMethod} onChange={e => setCommercial({...commercial, paymentMethod: e.target.value})} className={fieldCls} placeholder="Ex: à vista, boleto faturado, etc." />
              </div>
              <div>
                <label className={labelCls}>Entrada (%)</label>
                <input type="number" value={commercial.downPaymentPercentage} onChange={e => {
                  const pct = Number(e.target.value);
                  const val = Math.round(commercial.finalValue * (pct / 100) * 100) / 100;
                  setCommercial({...commercial, downPaymentPercentage: pct, downPaymentValue: val});
                }} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Quantidade de Parcelas</label>
                <input type="number" min={1} value={commercial.installments} onChange={e => setCommercial({...commercial, installments: Number(e.target.value)})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Observações Comerciais</label>
                <input value={commercial.commercialNotes} onChange={e => setCommercial({...commercial, commercialNotes: e.target.value})} className={fieldCls} placeholder="Notas financeiras adicionais" />
              </div>
            </div>
          </div>
        )}

        {/* STEP 6: PRAZOS E GARANTIAS */}
        {step === 6 && (
          <div className={sectionCls}>
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#b07d3b]" />
                Prazos e Garantias
              </h2>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <span className="text-xs font-black text-[#0a192f] uppercase tracking-wider block mb-2 border-b border-slate-50 pb-1">Prazos de Execução</span>
              </div>
              <div>
                <label className={labelCls}>Prazo de Instalação *</label>
                <input value={deadlines.installationDeadline} onChange={e => setDeadlines({...deadlines, installationDeadline: e.target.value})} className={fieldCls} placeholder="Ex: 1 a 7 dias úteis" />
              </div>
              <div>
                <label className={labelCls}>Contar Prazo Após</label>
                <input value={deadlines.deadlineStartCondition} onChange={e => setDeadlines({...deadlines, deadlineStartCondition: e.target.value})} className={fieldCls} placeholder="Ex: assinatura do contrato" />
              </div>
              <div>
                <label className={labelCls}>Prazo de Projeto & Eng.</label>
                <input value={deadlines.projectDeadline} onChange={e => setDeadlines({...deadlines, projectDeadline: e.target.value})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Prazo de Homologação</label>
                <input value={deadlines.approvalDeadline} onChange={e => setDeadlines({...deadlines, approvalDeadline: e.target.value})} className={fieldCls} />
              </div>

              <div className="col-span-2 mt-2">
                <span className="text-xs font-black text-[#0a192f] uppercase tracking-wider block mb-2 border-b border-slate-50 pb-1">Garantias Globais</span>
              </div>
              <div>
                <label className={labelCls}>Garantia dos Módulos</label>
                <input value={warranties.moduleWarranty} onChange={e => setWarranties({...warranties, moduleWarranty: e.target.value})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Garantia do Inversor</label>
                <input value={warranties.inverterWarranty} onChange={e => setWarranties({...warranties, inverterWarranty: e.target.value})} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Garantia da Instalação / Serviços</label>
                <input value={warranties.installationWarranty} onChange={e => setWarranties({...warranties, installationWarranty: e.target.value})} className={fieldCls} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 7: IDENTIDADE VISUAL E IMAGENS */}
        {step === 7 && (
          <div className={sectionCls}>
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <ImageIcon size={16} className="text-[#b07d3b]" />
                Identidade Visual e Imagens
              </h2>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Logo Principal (Empresa)</label>
                  <input type="file" accept="image/*" onChange={e => e.target.files && handleImageUpload('logoUrl', e.target.files[0])} className="text-xs" />
                </div>
                <div>
                  <label className={labelCls}>Assinatura Digitalizada</label>
                  <input type="file" accept="image/*" onChange={e => e.target.files && handleImageUpload('signatureUrl', e.target.files[0])} className="text-xs" />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Imagem da Capa (Usina/Painéis)</label>
                  <input type="file" accept="image/*" onChange={e => e.target.files && handleImageUpload('coverImageUrl', e.target.files[0])} className="text-xs w-full" />
                </div>
                <div>
                  <label className={labelCls}>QR Code de Contato (Vendedor)</label>
                  <input type="file" accept="image/*" onChange={e => e.target.files && handleImageUpload('qrCodeUrl', e.target.files[0])} className="text-xs" />
                </div>
              </div>
              
              <div className="border-t border-slate-100 pt-3 space-y-3">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Customização de Textos</h3>
                <div>
                  <label className={labelCls}>Título da Capa</label>
                  <input value={customTexts.coverTitle} onChange={e => setCustomTexts({...customTexts, coverTitle: e.target.value})} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Chamada Comercial de Fechamento</label>
                  <input value={customTexts.commercialCallToAction} onChange={e => setCustomTexts({...customTexts, commercialCallToAction: e.target.value})} className={fieldCls} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 8: FINALIZAÇÃO E SALVAMENTO */}
        {step === 8 && (
          <div className={sectionCls}>
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-widest flex items-center gap-2">
                <Sparkles size={16} className="text-[#b07d3b]" />
                Finalização da Proposta
              </h2>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Número da Proposta</label>
                  <input value={proposal.number} onChange={e => setProposal({...proposal, number: e.target.value})} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select value={proposal.status} onChange={e => setProposal({...proposal, status: e.target.value})} className={fieldCls}>
                    <option value="Rascunho">Rascunho</option>
                    <option value="Enviada">Enviada</option>
                    <option value="Em Análise">Em Análise</option>
                    <option value="Aprovada">Aprovada</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Data de Emissão</label>
                  <input type="date" value={proposal.issueDate} onChange={e => setProposal({...proposal, issueDate: e.target.value})} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Data de Expiração</label>
                  <input type="date" value={proposal.expirationDate} onChange={e => setProposal({...proposal, expirationDate: e.target.value})} className={fieldCls} />
                </div>
              </div>
              
              <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-3">
                <CheckCircle size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-800 space-y-1">
                  <p className="font-bold">Tudo pronto para salvar!</p>
                  <p>O formulário está validado e a pré-visualização ao lado reflete os dados fornecidos em tempo real. Clique em salvar para gravar no histórico de propostas.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step Navigation Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setStep(s => Math.max(1, s - 1) as Step)}
            disabled={step === 1}
            className="px-4 py-2 border-2 border-slate-200 text-slate-500 font-bold rounded-xl hover:bg-slate-50 disabled:opacity-30 text-xs transition-all"
          >
            ← Anterior
          </button>
          
          {step < 8 ? (
            <button
              type="button"
              onClick={() => setStep(s => Math.min(8, s + 1) as Step)}
              className="px-6 py-2 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] text-xs transition-all shadow-md"
            >
              Próximo →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="px-8 py-2 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] text-xs transition-all shadow-md flex items-center gap-1.5"
            >
              {isSaving ? (
                <div className="w-3.5 h-3.5 border-2 border-[#d4a373] border-t-transparent rounded-full animate-spin" />
              ) : "✓ Salvar Proposta"}
            </button>
          )}
        </div>

      </div>

      {/* RIGHT COLUMN: Real-time HTML Preview */}
      <div className="w-full lg:w-1/2 flex flex-col space-y-4 bg-slate-100 p-6 rounded-3xl border border-slate-200">
        {(() => {
          const company = debouncedCompany;
          const client = debouncedClient;
          const solarSystem = debouncedSolarSystem;
          const equipment = debouncedEquipment;
          const commercial = debouncedCommercial;
          const deadlines = debouncedDeadlines;
          const warranties = debouncedWarranties;
          const assets = debouncedAssets;
          const customTexts = debouncedCustomTexts;
          const proposal = debouncedProposal;

          return (
            <>
        
        {/* Preview Header controls */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Eye size={16} className="text-slate-500" />
            <span className="text-xs font-black text-slate-500 uppercase tracking-widest">Pré-visualização da Usina</span>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setPreviewZoom(z => Math.max(0.4, z - 0.05))} 
              className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
              title="Reduzir"
            >
              <ZoomOut size={13} />
            </button>
            <button 
              onClick={() => setPreviewZoom(z => Math.min(1.0, z + 0.05))} 
              className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
              title="Ampliar"
            >
              <ZoomIn size={13} />
            </button>
            <button 
              onClick={() => setPreviewZoom(0.65)} 
              className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
              title="Restaurar"
            >
              <Maximize size={13} />
            </button>
          </div>
          
          <div className="flex items-center gap-2.5 bg-white px-2 py-1 rounded-lg border border-slate-200">
            <button 
              onClick={() => setViewAllPreview(false)}
              className={`px-2.5 py-1 text-[10px] font-black uppercase rounded-md transition-all ${!viewAllPreview ? "bg-[#0a192f] text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              Página Única
            </button>
            <button 
              onClick={() => setViewAllPreview(true)}
              className={`px-2.5 py-1 text-[10px] font-black uppercase rounded-md transition-all ${viewAllPreview ? "bg-[#0a192f] text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              Ver Todas
            </button>
          </div>
        </div>

        {/* Page navigator for Single Page mode */}
        {!viewAllPreview && (
          <div className="flex items-center justify-center gap-4 bg-white/70 py-2 px-4 rounded-xl border border-slate-200/50 max-w-xs mx-auto">
            <button 
              onClick={() => setPreviewPage(p => Math.max(1, p - 1))}
              disabled={previewPage === 1}
              className="p-1 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg text-slate-500 disabled:opacity-30"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-black text-slate-700">Pág {previewPage} de 5</span>
            <button 
              onClick={() => setPreviewPage(p => Math.min(5, p + 1))}
              disabled={previewPage === 5}
              className="p-1 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg text-slate-500 disabled:opacity-30"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Interactive Sheets Container */}
        <div className="flex-1 overflow-auto flex flex-col items-center py-6 min-h-[500px]">
          <div 
            style={{ transform: `scale(${previewZoom})`, transformOrigin: "top center" }} 
            className="flex flex-col gap-6"
          >
            {/* RENDER SHEET FUNCTION */}
            {Array.from({ length: 5 }).map((_, pageIdx) => {
              const pageNum = pageIdx + 1;
              if (!viewAllPreview && previewPage !== pageNum) return null;
              
              return (
                <div 
                  key={pageNum} 
                  className="w-[210mm] h-[297mm] bg-white border border-slate-350 shadow-2xl relative p-[15mm] flex flex-col justify-between select-none"
                  style={{ boxSizing: "border-box" }}
                >
                  
                  {/* HEADER (OMITTED ON COVER PAGE 1) */}
                  {pageNum > 1 && (
                    <div className="absolute top-[8mm] left-[15mm] right-[15mm] flex items-center justify-between border-b-2 border-[#b07d3b] pb-2 h-[12mm] box-border">
                      <div className="flex items-center gap-3">
                        {assets.qrCodeUrl ? (
                          <img src={assets.qrCodeUrl} className="h-[10mm] w-[10mm] object-contain" alt="QR" />
                        ) : (
                          <div className="h-[10mm] w-[10mm] bg-[#0a192f] text-[#d4a373] flex items-center justify-center rounded-md font-bold text-[8px]">QR</div>
                        )}
                        <div>
                          <span className="text-[10px] font-black text-[#0a192f] uppercase tracking-wider block">{company.tradeName || "VEELUEN SOLUTIONS"}</span>
                          {company.instagram && <span className="text-[7px] text-slate-400 block font-semibold">Insta: {company.instagram}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Proposta de Usina Solar</span>
                        <span className="text-[10px] font-black text-[#0a192f] block mt-0.5">Nº {proposal.number}</span>
                      </div>
                    </div>
                  )}

                  {/* FOOTER (OMITTED ON COVER PAGE 1) */}
                  {pageNum > 1 && (
                    <div className="absolute bottom-[8mm] left-[15mm] right-[15mm] flex items-center justify-between border-t border-slate-200 pt-2 h-[10mm] box-border text-[8px] text-slate-400">
                      <span>{company.tradeName || company.legalName} • {company.website || "www.veeluensolutions.com.br"} • {company.email}</span>
                      <span className="font-extrabold text-[#b07d3b]">Pág {pageNum}/5</span>
                    </div>
                  )}

                  {/* BODY CONTENT DEPENDING ON PAGE NUMBER */}
                  
                  {/* PAGE 1: CAPA */}
                  {pageNum === 1 && (
                    <div className="flex-1 flex flex-col justify-between -m-[15mm] h-[297mm]">
                      {/* Top Cover Image banner */}
                      <div className="h-[135mm] w-full bg-[#0a192f] relative overflow-hidden flex items-center justify-center">
                        {assets.coverImageUrl ? (
                          <img src={assets.coverImageUrl} className="w-full h-full object-cover" alt="Solar" />
                        ) : (
                          <span className="text-white font-black text-4xl tracking-widest">ENERGIA SOLAR</span>
                        )}
                      </div>
                      {/* Gold separator */}
                      <div className="h-1.5 bg-[#b07d3b] w-full" />
                      
                      {/* Cover Details */}
                      <div className="flex-1 p-[15mm] flex flex-col justify-between">
                        <div className="space-y-4">
                          <div className="bg-[#0a192f] text-[#d4a373] text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-md inline-block">
                            Proposta Comercial
                          </div>
                          <h1 className="text-3xl font-black text-[#0a192f] leading-none uppercase max-w-xl">{customTexts.coverTitle}</h1>
                          <p className="text-sm font-black text-[#b07d3b] uppercase tracking-wider">{company.tradeName}</p>
                          
                          {/* Client Box */}
                          <div className="border-l-4 border-[#b07d3b] pl-4 py-2 mt-4 space-y-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Preparado para</span>
                            <span className="text-lg font-black text-[#0a192f] block leading-tight">{client.name || "Nome do Cliente"}</span>
                            {client.responsibleName && <span className="text-[10px] font-bold text-slate-500 block">A/C: {client.responsibleName}</span>}
                            {client.document && <span className="text-[10px] font-bold text-slate-500 block">CPF/CNPJ: {client.document}</span>}
                            {client.city && <span className="text-[10px] font-bold text-slate-500 block">{client.city} - {client.state}</span>}
                          </div>
                        </div>

                        {/* Capa bottom Metadata info */}
                        <div className="space-y-6 pt-4 border-t border-slate-100">
                          <div className="flex gap-12">
                            <div>
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Data</span>
                              <span className="text-xs font-black text-[#0a192f]">{new Date(proposal.issueDate).toLocaleDateString("pt-BR")}</span>
                            </div>
                            <div>
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Proposta</span>
                              <span className="text-xs font-black text-[#0a192f]">Nº {proposal.number}</span>
                            </div>
                            <div>
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Validade</span>
                              <span className="text-xs font-black text-[#0a192f]">{new Date(proposal.expirationDate || Date.now()).toLocaleDateString("pt-BR")}</span>
                            </div>
                          </div>
                          
                          {/* Emissor Footer */}
                          <div className="flex items-center justify-between border-t border-slate-150 pt-3">
                            <span className="text-[8px] font-semibold text-slate-400">{company.address}, {company.city} - {company.state}</span>
                            {company.logoUrl ? (
                              <img src={company.logoUrl} className="h-[10mm] object-contain" alt="Logo" />
                            ) : (
                              <span className="text-xs font-black text-[#0a192f]">{company.tradeName}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PAGE 2: COMO FUNCIONA */}
                  {pageNum === 2 && (
                    <div className="flex-1 mt-[10mm] flex flex-col justify-between pb-[10mm]">
                      <div>
                        <span className="text-[8px] font-black text-[#b07d3b] uppercase tracking-widest">Tecnologia & Sustentabilidade</span>
                        <h2 className="text-xl font-black text-[#0a192f] mt-0.5">{customTexts.solarHowItWorksTitle}</h2>
                        <div className="h-0.5 bg-[#b07d3b] w-12 mt-1 mb-4" />
                        
                        {/* Diagram mockups */}
                        <div className="grid grid-cols-4 gap-2 mb-6">
                          {[
                            { step: "A", text: "A luz solar atinge os painéis gerando energia elétrica CC." },
                            { step: "B", text: "A energia produzida é enviada ao inversor solar." },
                            { step: "C", text: "O inversor converte a energia para uso no imóvel (CA)." },
                            { step: "D", text: "A energia é consumida e o excedente vai para a rede da concessionária." }
                          ].map(d => (
                            <div key={d.step} className="bg-slate-50 p-2 rounded-lg border border-slate-200/50 text-center flex flex-col items-center">
                              <div className="h-5 w-5 bg-[#0a192f] text-white rounded-full flex items-center justify-center text-[10px] font-black mb-1.5">{d.step}</div>
                              <p className="text-[8px] text-slate-600 leading-snug">{d.text}</p>
                            </div>
                          ))}
                        </div>

                        <span className="text-[8px] font-black text-[#b07d3b] uppercase tracking-widest">Principais Vantagens</span>
                        <h2 className="text-xl font-black text-[#0a192f] mt-0.5">Alguns Benefícios</h2>
                        <div className="h-0.5 bg-[#b07d3b] w-12 mt-1 mb-4" />

                        {/* Benefits cards layout */}
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { icon: "💰", title: "Redução na conta de luz", desc: "Economize até 95% na fatura mensal de eletricidade." },
                            { icon: "🛡️", title: "Longa vida útil", desc: "Aparelhos duráveis com mais de 25-30 anos de operação." },
                            { icon: "⚡", title: "Baixo risco financeiro", desc: "Excelente retorno se comparado com aplicações comuns." },
                            { icon: "🔑", title: "Garantias asseguradas", desc: "Longos prazos concedidos pelas maiores fabricantes." },
                            { icon: "🏡", title: "Valorização do imóvel", desc: "Aumente imediatamente o valor de revenda da sua propriedade." },
                            { icon: "🌱", title: "Sustentabilidade pura", desc: "Reduza ativamente a emissão de carbono com energia limpa." }
                          ].map((b, idx) => (
                            <div key={idx} className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex items-start gap-2.5">
                              <span className="text-sm">{b.icon}</span>
                              <div>
                                <h4 className="text-[10px] font-black text-[#0a192f]">{b.title}</h4>
                                <p className="text-[8px] text-slate-500 mt-1 leading-snug">{b.desc}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PAGE 3: ESCOPO DOS SERVIÇOS */}
                  {pageNum === 3 && (
                    <div className="flex-1 mt-[10mm] flex flex-col justify-between pb-[10mm]">
                      <div>
                        <span className="text-[8px] font-black text-[#b07d3b] uppercase tracking-widest">Nossas Etapas</span>
                        <h2 className="text-xl font-black text-[#0a192f] mt-0.5">{customTexts.servicesTitle}</h2>
                        <div className="h-0.5 bg-[#b07d3b] w-12 mt-1 mb-5" />

                        {/* 6 service block layouts in green gradient style */}
                        <div className="space-y-2.5">
                          {[
                            { icon: "📋", title: "PROJETO & ENGENHARIA", desc: "Elaboração de memorial, diagramas elétricos e homologação assinados por profissional habilitado." },
                            { icon: "🔧", title: "INSTALAÇÃO COMPLETA", desc: "Instalação mecânica robusta e cabeamento elétrico completo de alta segurança." },
                            { icon: "🚚", title: "LOGÍSTICA TOTAL", desc: "Frete especializado e seguro integral de todos os equipamentos até a entrega final no local." },
                            { icon: "📱", title: "MONITORAMENTO WI-FI", desc: "Acompanhamento online da produção energética diária pelo celular ou computador." },
                            { icon: "⚡", title: "HOMOLOGAÇÃO NA CONCESSIONÁRIA", desc: "Processamento burocrático e trâmites regulatórios simplificados para conexão com a concessionária." },
                            { icon: "🛠️", title: "MANUTENÇÃO E SUPORTE", desc: "Planos disponíveis de lavagem e manutenção para assegurar a melhor eficiência operacional." }
                          ].map((s, idx) => (
                            <div key={idx} className="flex items-center p-3.5 bg-emerald-50/50 border-l-4 border-emerald-400 rounded-r-lg gap-4">
                              <span className="text-lg">{s.icon}</span>
                              <div>
                                <h4 className="text-[10px] font-black text-[#0a192f]">{s.title}</h4>
                                <p className="text-[8.5px] text-emerald-800 font-semibold mt-0.5 leading-snug">{s.desc}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PAGE 4: PROPOSTA PERSONALIZADA */}
                  {pageNum === 4 && (
                    <div className="flex-1 mt-[10mm] flex flex-col justify-between pb-[10mm]">
                      <div>
                        <span className="text-[8px] font-black text-[#b07d3b] uppercase tracking-widest">Especificações Gerais</span>
                        <h2 className="text-xl font-black text-[#0a192f] mt-0.5">Proposta Personalizada</h2>
                        <div className="h-0.5 bg-[#b07d3b] w-12 mt-1 mb-4" />

                        {/* Tech info row */}
                        <div className="grid grid-cols-3 gap-2 mb-4">
                          <div className="bg-[#fdfbf7] p-2 rounded border border-slate-200">
                            <span className="text-[7px] text-slate-400 font-black uppercase">Geração Mensal</span>
                            <p className="text-[10px] font-black text-[#0a192f] mt-0.5">{`${solarSystem.monthlyGeneration} ${solarSystem.generationUnit || "kWh/mês"}`}</p>
                          </div>
                          <div className="bg-[#fdfbf7] p-2 rounded border border-slate-200">
                            <span className="text-[7px] text-slate-400 font-black uppercase">Potência Usina</span>
                            <p className="text-[10px] font-black text-[#0a192f] mt-0.5">{solarSystem.installedPowerKwp} kWp</p>
                          </div>
                          <div className="bg-[#fdfbf7] p-2 rounded border border-slate-200">
                            <span className="text-[7px] text-slate-400 font-black uppercase">Módulos</span>
                            <p className="text-[10px] font-black text-[#0a192f] mt-0.5">{solarSystem.moduleQuantity} unid.</p>
                          </div>
                        </div>

                        {/* Equipment Table */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                          <div className="grid grid-cols-12 bg-[#0a192f] text-[#d4a373] p-1.5 text-[8px] font-black uppercase">
                            <div className="col-span-1 text-center">Qtd</div>
                            <div className="col-span-6">Equipamento</div>
                            <div className="col-span-3">Marca</div>
                            <div className="col-span-2 text-center">Garantia</div>
                          </div>
                          <div className="divide-y divide-slate-100 max-h-[120px] overflow-hidden">
                            {equipment.slice(0, 4).map((eq, i) => (
                              <div key={i} className="grid grid-cols-12 p-1.5 text-[8px] font-semibold text-slate-700">
                                <div className="col-span-1 text-center font-bold">{eq.quantity}</div>
                                <div className="col-span-6 font-bold text-[#0a192f] truncate">{eq.name || eq.description}</div>
                                <div className="col-span-3 truncate">{eq.brand}</div>
                                <div className="col-span-2 text-center">{eq.warranty}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Deadlines short note */}
                        <p className="text-[7.5px] text-slate-400 font-semibold mb-4">
                          * Prazo estimado de instalação: {deadlines.installationDeadline} contados {deadlines.deadlineStartCondition}.
                        </p>

                        {/* Investment highlight box */}
                        <div className="bg-[#0a192f] p-4 rounded-lg flex flex-col justify-between text-white mb-4">
                          <span className="text-[8px] font-black text-[#d4a373] uppercase tracking-wider">Valor do Investimento</span>
                          <div className="flex justify-between items-baseline mt-1.5">
                            <span className="text-xl font-black text-[#b07d3b]">
                              {commercial.finalValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </span>
                            <span className="text-xs font-black uppercase">{commercial.paymentMethod}</span>
                          </div>
                          <span className="text-[8px] text-slate-350 italic mt-2">({commercial.valueInWords})</span>
                        </div>

                        {/* Custom CTA */}
                        <p className="text-[9px] text-[#0a192f] font-black text-center mb-5">{customTexts.commercialCallToAction}</p>

                        {/* Signatures */}
                        <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-150">
                          <div className="text-center">
                            {company.signatureUrl ? (
                              <img src={company.signatureUrl} className="h-8 object-contain mx-auto mb-1" alt="sig" />
                            ) : (
                              <div className="h-8" />
                            )}
                            <div className="w-32 h-[1px] bg-slate-300 mx-auto my-1" />
                            <span className="text-[8px] font-black text-[#0a192f] block">{company.responsibleName}</span>
                            <span className="text-[7px] text-slate-400 block">{company.responsibleRole}</span>
                          </div>
                          <div className="text-center">
                            <div className="h-8" />
                            <div className="w-32 h-[1px] bg-slate-300 mx-auto my-1" />
                            <span className="text-[8px] font-black text-[#0a192f] block">{client.name}</span>
                            <span className="text-[7px] text-slate-400 block">Aceite / Assinatura do Cliente</span>
                          </div>
                        </div>

                      </div>
                    </div>
                  )}

                  {/* PAGE 5: SEGURANÇA E CONFIANÇA */}
                  {pageNum === 5 && (
                    <div className="flex-1 mt-[10mm] flex flex-col justify-between pb-[10mm]">
                      <div>
                        <span className="text-[8px] font-black text-[#b07d3b] uppercase tracking-widest">Termos e Condições</span>
                        <h2 className="text-xl font-black text-[#0a192f] mt-0.5">Segurança & Confiança na Compra</h2>
                        <div className="h-0.5 bg-[#b07d3b] w-12 mt-1 mb-5" />

                        {/* 3 blocks */}
                        <div className="space-y-4">
                          <div className="bg-slate-55/40 p-3 rounded border border-slate-200">
                            <h4 className="text-[10px] font-black text-[#0a192f] uppercase tracking-wide">1. Facilidade e Garantia na Compra</h4>
                            <p className="text-[8.5px] text-slate-500 mt-1 leading-snug">
                              {commercial.downPaymentPercentage
                                ? `Com ${commercial.downPaymentPercentage}% de entrada, o projeto será iniciado de acordo com as condições contratuais.`
                                : "A execução dos serviços segue o fluxo estabelecido de pagamento, proporcionando total conformidade regulatória."}
                            </p>
                          </div>
                          
                          <div className="bg-slate-55/40 p-3 rounded border border-slate-200">
                            <h4 className="text-[10px] font-black text-[#0a192f] uppercase tracking-wide">2. Equipamentos de Alta Qualidade</h4>
                            <p className="text-[8.5px] text-slate-500 mt-1 leading-snug">
                              Equipamentos com garantias oficiais de fabricação e durabilidade: Módulos fotovoltaicos com {warranties.moduleWarranty || "30 anos"} e Inversor com {warranties.inverterWarranty || "25 anos"}.
                            </p>
                          </div>
                          
                          <div className="bg-slate-55/40 p-3 rounded border border-slate-200">
                            <h4 className="text-[10px] font-black text-[#0a192f] uppercase tracking-wide">3. Garantia de Instalação</h4>
                            <p className="text-[8.5px] text-slate-500 mt-1 leading-snug">
                              Mão de obra de engenharia certificada sob as normas de segurança (NR-10 e NR-35) com garantia estendida de {warranties.installationWarranty || "2 anos"} sobre o serviço.
                            </p>
                          </div>
                        </div>

                        <p className="text-[8.5px] text-slate-500 text-justify mt-5 leading-snug">
                          {customTexts.closingText || "Energia sustentável também representa segurança, economia e valorização do patrimônio. Conte com uma empresa preparada para oferecer tecnologia, durabilidade e atendimento especializado."}
                        </p>
                        
                        <p className="text-xs font-black text-[#b07d3b] text-center mt-6 uppercase tracking-wider">{customTexts.slogan || `${company.tradeName} — O futuro da energia está em boas mãos.`}</p>

                        <p className="text-[8px] font-black text-slate-400 text-center mt-3 uppercase tracking-widest">
                          Proposta Válida até {new Date(proposal.expirationDate || Date.now()).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                  )}

                </div>
              );
            })}
            </div>
          </div>
        </>
      );
    })()}
  </div>

    </div>
  );
}

export default function NewSolarProposalPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center bg-[#0a192f] text-white font-bold">Carregando formulário...</div>}>
      <NewSolarProposalPageContent />
    </Suspense>
  );
}
