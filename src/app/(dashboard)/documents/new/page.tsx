"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, FileText, Users, Briefcase, ClipboardList, DollarSign, StickyNote, AlertCircle } from "lucide-react";
import { DocumentItem } from "@/types/document";
import { apiFetch } from "@/lib/api";
import { documentTemplates } from "../templates";

const docTypes = ["Orçamento", "Proposta Técnica", "Relatório"];
const services = ["ETE", "Consultoria Ambiental", "Energia Solar", "ESG", "NR-13", "Resíduos", "Caçamba"];



const emptyItem = (): DocumentItem => ({ description: "", quantity: 1, unit: "Serv.", unitValue: 0, total: 0 });

type Step = 1 | 2 | 3 | 4;

const steps = [
  { id: 1, label: "Dados Gerais", icon: FileText },
  { id: 2, label: "Escopo Técnico", icon: ClipboardList },
  { id: 3, label: "Investimento", icon: DollarSign },
  { id: 4, label: "Condições", icon: StickyNote },
];

export default function NewDocumentPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [clients, setClients] = useState<any[]>([]);
  
  useEffect(() => {
    async function loadClients() {
      try {
        const response = await apiFetch<any[]>(`/v1/contacts`);
        const mapped = response.map(c => ({
          id: String(c.id),
          name: c.name,
          contact_person: c.contact_person,
          email: c.email,
          phone: c.phone || c.contact_id,
        }));
        setClients(mapped);
      } catch (err: any) {
        console.error("Erro ao carregar clientes do backend, usando fallback local...", err);
        const stored = typeof window !== 'undefined' ? localStorage.getItem('clients') : null;
        if (stored) {
          setClients(JSON.parse(stored));
        } else {
          setClients([
            { id: "1", name: "Prefeitura de Campinas" },
            { id: "2", name: "Termoelétrica Santa Branca" },
            { id: "3", name: "Agropecuária Verde Campo" },
            { id: "4", name: "Construtora BH Engenharia" },
            { id: "5", name: "Supermercados NovaMar" },
          ]);
        }
      }
    }
    loadClients();
  }, []);

  // Form state
  const [form, setForm] = useState({
    title: "",
    type: "",
    service: "",
    clientId: "",
    clientName: "",
    clientContact: "",
    clientEmail: "",
    clientPhone: "",
    clientAddress: "",
    clientCnpj: "",
    objective: "",
    scope: "",
    activities: [""],
    deadline: "",
    validity: "30 dias",
    paymentTerms: "",
    observations: "",
    status: "Rascunho",
  });
  const [items, setItems] = useState<DocumentItem[]>([emptyItem()]);

  const setField = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  const handleClientChange = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    setForm(f => {
      const clientName = client ? client.name : "";
      const clientContact = client ? (client.contact_person || "") : "";
      const clientEmail = client ? (client.email || "") : "";
      const clientPhone = client ? (client.phone || "") : "";
      
      let newTitle = f.title;
      if (!f.title && f.service) {
        const templateMap: Record<string, string> = {
          "ETE": "Gestão e Consultoria de ETE",
          "Consultoria Ambiental": "Diagnóstico Ambiental",
          "Energia Solar": "Energia Solar",
          "ESG": "ESG e Sustentabilidade",
          "NR-13": "NR-13",
          "Resíduos": "Transporte de Resíduos",
          "Caçamba": "Aluguel de Caçambas"
        };
        const templateKey = templateMap[f.service];
        const template = templateKey ? documentTemplates[templateKey] : null;
        if (template) {
          newTitle = `${template.title} - ${clientName}`;
        }
      }
      
      return {
        ...f,
        clientId,
        clientName,
        clientContact,
        clientEmail,
        clientPhone,
        title: newTitle
      };
    });
  };

  const handleServiceChange = (service: string) => {
    const templateMap: Record<string, string> = {
      "ETE": "Gestão e Consultoria de ETE",
      "Consultoria Ambiental": "Diagnóstico Ambiental",
      "Energia Solar": "Energia Solar",
      "ESG": "ESG e Sustentabilidade",
      "NR-13": "NR-13",
      "Resíduos": "Transporte de Resíduos",
      "Caçamba": "Aluguel de Caçambas"
    };
    
    const templateKey = templateMap[service];
    const template = templateKey ? documentTemplates[templateKey] : null;
    
    if (template && template.items) {
      setItems(template.items.map(item => ({ ...item })));
    } else {
      setItems([emptyItem()]);
    }
    
    setForm(f => {
      const client = clients.find(c => c.id === f.clientId);
      const clientSuffix = client ? ` - ${client.name}` : "";
      
      return {
        ...f,
        service,
        title: f.title || (template ? `${template.title}${clientSuffix}` : ""),
        objective: template ? `${template.presentation}\n\n${template.technicalScope}` : f.objective,
        scope: template ? template.technicalScope : f.scope,
        activities: template ? [...template.activities] : f.activities,
        observations: template ? template.observations : f.observations,
        paymentTerms: template ? template.commercialRecommendations : f.paymentTerms
      };
    });
  };

  // Items helpers
  const updateItem = (i: number, key: keyof DocumentItem, value: string | number) => {
    setItems(prev => prev.map((item, idx) => {
      if (idx !== i) return item;
      const updated = { ...item, [key]: value };
      updated.total = Number(updated.quantity) * Number(updated.unitValue);
      return updated;
    }));
  };
  const addItem = () => setItems(p => [...p, emptyItem()]);
  const removeItem = (i: number) => setItems(p => p.filter((_, idx) => idx !== i));

  // Activities helpers
  const setActivity = (i: number, value: string) => setForm(f => {
    const activities = [...f.activities];
    activities[i] = value;
    return { ...f, activities };
  });
  const addActivity = () => setForm(f => ({ ...f, activities: [...f.activities, ""] }));
  const removeActivity = (i: number) => setForm(f => ({ ...f, activities: f.activities.filter((_, idx) => idx !== i) }));

  const totalValue = items.reduce((s, i) => s + i.total, 0);
  const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const handleSubmit = async () => {
    setIsSaving(true);
    setError("");
    
    // Monta novo documento
    const client = clients.find(c => c.id === form.clientId);
    const newDoc = {
      id: "", // will be replaced by backend database id
      title: form.title,
      client: client ? client.name : "",
      type: form.type,
      service: form.service,
      value: formatCurrency(totalValue),
      date: new Date().toLocaleDateString("pt-BR"),
      status: form.status,
      details: { ...form, items },
    };

    try {
      await apiFetch("/v1/documents", {
        method: "POST",
        bodyData: {
          title: form.title,
          content: JSON.stringify(newDoc)
        }
      });
      
      // Fallback local storage update
      const stored = typeof window !== 'undefined' ? localStorage.getItem('documents') : null;
      const docs = stored ? JSON.parse(stored) : [];
      docs.push({
        ...newDoc,
        id: Date.now().toString()
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('documents', JSON.stringify(docs));
      }
      
      router.push("/documents");
    } catch (err: any) {
      setError(err.message || "Erro ao salvar o documento.");
      setIsSaving(false);
    }
  };

  const fieldCls = "w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white";
  const labelCls = "text-sm font-bold text-[#0a192f] block mb-1.5";
  const sectionCls = "bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/documents" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Novo Documento</h1>
          <p className="text-slate-500 mt-1 font-medium">Preencha os dados para gerar o documento.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Stepper */}
      <div className="flex items-center gap-0">
        {steps.map((s, i) => (
          <div key={s.id} className="flex items-center flex-1">
            <button
              onClick={() => setStep(s.id as Step)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all ${step === s.id ? "bg-[#0a192f] text-[#d4a373] shadow-lg" : step > s.id ? "bg-emerald-50 text-emerald-700" : "text-slate-400 hover:text-slate-600"}`}
            >
              <s.icon size={16} />
              {s.label}
            </button>
            {i < steps.length - 1 && <div className={`flex-1 h-0.5 mx-2 ${step > s.id ? "bg-emerald-300" : "bg-slate-200"}`} />}
          </div>
        ))}
      </div>

      {/* Step 1 – Dados Gerais */}
      {step === 1 && (
        <div className={sectionCls}>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]"><FileText size={20} /></div>
            <h2 className="text-lg font-black text-[#0a192f]">Dados Gerais</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-3">
              <label className={labelCls}>Título do Documento *</label>
              <input required value={form.title} onChange={e => setField("title", e.target.value)} placeholder="Ex: Proposta ETE - Município de Campinas" className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Tipo de Documento *</label>
              <select required value={form.type} onChange={e => setField("type", e.target.value)} className={fieldCls}>
                <option value="">Selecione o tipo</option>
                {docTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tipo de Serviço *</label>
              <select required value={form.service} onChange={e => handleServiceChange(e.target.value)} className={fieldCls}>
                <option value="">Selecione o serviço</option>
                {services.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status Inicial *</label>
              <select required value={form.status} onChange={e => setField("status", e.target.value)} className={fieldCls}>
                <option value="Rascunho">Rascunho</option>
                <option value="Enviada">Enviada</option>
                <option value="Em Análise">Em Análise</option>
                <option value="Aprovada">Aprovada</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className={labelCls}>Cliente *</label>
              <select required value={form.clientId} onChange={e => handleClientChange(e.target.value)} className={fieldCls}>
                <option value="">Selecione o cliente</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            {form.clientId && (
              <>
                <div>
                  <label className={labelCls}>Pessoa de Contato</label>
                  <input 
                    type="text" 
                    value={form.clientContact} 
                    onChange={e => setField("clientContact", e.target.value)} 
                    placeholder="Nome do contato principal" 
                    className={fieldCls} 
                  />
                </div>
                <div>
                  <label className={labelCls}>E-mail do Cliente</label>
                  <input 
                    type="email" 
                    value={form.clientEmail} 
                    onChange={e => setField("clientEmail", e.target.value)} 
                    placeholder="email@cliente.com" 
                    className={fieldCls} 
                  />
                </div>
                <div>
                  <label className={labelCls}>Telefone do Cliente</label>
                  <input 
                    type="text" 
                    value={form.clientPhone} 
                    onChange={e => setField("clientPhone", e.target.value)} 
                    placeholder="(00) 00000-0000" 
                    className={fieldCls} 
                  />
                </div>
                <div>
                  <label className={labelCls}>CNPJ do Cliente</label>
                  <input 
                    type="text" 
                    value={form.clientCnpj} 
                    onChange={e => setField("clientCnpj", e.target.value)} 
                    placeholder="00.000.000/0001-00" 
                    className={fieldCls} 
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Endereço do Cliente</label>
                  <input 
                    type="text" 
                    value={form.clientAddress} 
                    onChange={e => setField("clientAddress", e.target.value)} 
                    placeholder="Rua, Número, Bairro, Cidade - UF" 
                    className={fieldCls} 
                  />
                </div>
              </>
            )}
            <div className="md:col-span-2">
              <label className={labelCls}>Objetivo do Documento *</label>
              <textarea required rows={4} value={form.objective} onChange={e => setField("objective", e.target.value)} placeholder="Descreva o objetivo principal desta proposta ou relatório..." className={`${fieldCls} resize-none`} />
            </div>
          </div>
        </div>
      )}

      {/* Step 2 – Escopo Técnico */}
      {step === 2 && (
        <div className={sectionCls}>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]"><ClipboardList size={20} /></div>
            <h2 className="text-lg font-black text-[#0a192f]">Escopo Técnico</h2>
          </div>
          <div className="space-y-6">
            <div>
              <label className={labelCls}>Descrição do Escopo *</label>
              <textarea required rows={5} value={form.scope} onChange={e => setField("scope", e.target.value)} placeholder="Detalhe o escopo completo dos serviços a serem prestados..." className={`${fieldCls} resize-none`} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className={labelCls + " mb-0"}>Atividades Inclusas</label>
                <button type="button" onClick={addActivity} className="text-xs font-bold text-[#b07d3b] hover:text-[#0a192f] flex items-center gap-1 transition-colors">
                  <Plus size={14} /> Adicionar
                </button>
              </div>
              <div className="space-y-3">
                {form.activities.map((act, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-[#b07d3b] shrink-0" />
                    <input value={act} onChange={e => setActivity(i, e.target.value)} placeholder={`Atividade ${i + 1}`} className={`${fieldCls} flex-1`} />
                    {form.activities.length > 1 && (
                      <button type="button" onClick={() => removeActivity(i)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 3 – Investimento */}
      {step === 3 && (
        <div className={sectionCls}>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]"><DollarSign size={20} /></div>
            <h2 className="text-lg font-black text-[#0a192f]">Itens de Investimento</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm mb-4">
              <thead>
                <tr className="border-b-2 border-slate-200">
                  <th className="text-left py-2 pr-3 text-xs font-black text-slate-400 uppercase tracking-wider w-1/2">Descrição</th>
                  <th className="text-center py-2 px-2 text-xs font-black text-slate-400 uppercase tracking-wider w-24">Qtd</th>
                  <th className="text-center py-2 px-2 text-xs font-black text-slate-400 uppercase tracking-wider w-24">Un.</th>
                  <th className="text-right py-2 px-2 text-xs font-black text-slate-400 uppercase tracking-wider w-36">Valor Unit.</th>
                  <th className="text-right py-2 px-2 text-xs font-black text-slate-400 uppercase tracking-wider w-32">Total</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3">
                      <input value={item.description} onChange={e => updateItem(i, "description", e.target.value)} placeholder="Descreva o item" className={fieldCls} />
                    </td>
                    <td className="py-2 px-2">
                      <input type="number" min={1} value={item.quantity} onChange={e => updateItem(i, "quantity", Number(e.target.value))} className="w-full px-2 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white text-center" />
                    </td>
                    <td className="py-2 px-2">
                      <select value={item.unit} onChange={e => updateItem(i, "unit", e.target.value)} className="w-full px-2 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white">
                        <option>Serv.</option><option>Un.</option><option>Lote</option><option>m²</option><option>m³</option><option>hr</option>
                      </select>
                    </td>
                    <td className="py-2 px-2">
                      <input type="number" min={0} step={0.01} value={item.unitValue} onChange={e => updateItem(i, "unitValue", Number(e.target.value))} className="w-full px-2.5 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white text-right" />
                    </td>
                    <td className="py-2 px-2 text-right">
                      <span className="font-black text-[#0a192f] text-sm">{formatCurrency(item.total)}</span>
                    </td>
                    <td className="py-2 pl-2">
                      {items.length > 1 && (
                        <button type="button" onClick={() => removeItem(i)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button type="button" onClick={addItem} className="flex items-center gap-2 text-sm font-bold text-[#b07d3b] hover:text-[#0a192f] transition-colors mb-6">
            <Plus size={16} /> Adicionar Item
          </button>

          <div className="flex justify-end">
            <div className="bg-[#0a192f] px-6 py-4 rounded-xl flex items-center gap-6">
              <span className="text-[#d4a373] font-bold text-sm uppercase tracking-wider">Valor Total</span>
              <span className="text-[#d4a373] font-black text-2xl">{formatCurrency(totalValue)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Step 4 – Condições Comerciais */}
      {step === 4 && (
        <div className={sectionCls}>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]"><StickyNote size={20} /></div>
            <h2 className="text-lg font-black text-[#0a192f]">Condições Comerciais</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className={labelCls}>Prazo de Execução *</label>
              <input required value={form.deadline} onChange={e => setField("deadline", e.target.value)} placeholder="Ex: 120 dias corridos após assinatura" className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Validade da Proposta *</label>
              <input required value={form.validity} onChange={e => setField("validity", e.target.value)} placeholder="Ex: 30 dias" className={fieldCls} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Forma de Pagamento *</label>
              <textarea required rows={3} value={form.paymentTerms} onChange={e => setField("paymentTerms", e.target.value)} placeholder="Ex: 30% de entrada, 40% na entrega do projeto e 30% após comissionamento" className={`${fieldCls} resize-none`} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Observações</label>
              <textarea rows={4} value={form.observations} onChange={e => setField("observations", e.target.value)} placeholder="Informações adicionais, exclusões de escopo, notas técnicas..." className={`${fieldCls} resize-none`} />
            </div>
          </div>
        </div>
      )}

      {/* Nav Buttons */}
      <div className="flex items-center justify-between pb-8">
        <button
          type="button"
          onClick={() => setStep(s => Math.max(1, s - 1) as Step)}
          disabled={step === 1}
          className="px-6 py-3 border-2 border-slate-200 text-slate-500 font-bold rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-all disabled:opacity-30"
        >
          ← Anterior
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep(s => Math.min(4, s + 1) as Step)}
            className="px-8 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10"
          >
            Próximo →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-10 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 disabled:opacity-70 flex items-center gap-2"
          >
            {isSaving ? (
              <><div className="w-4 h-4 border-2 border-[#d4a373] border-t-transparent rounded-full animate-spin" /> Salvando...</>
            ) : "✓ Gerar Documento"}
          </button>
        )}
      </div>
    </div>
  );
}
