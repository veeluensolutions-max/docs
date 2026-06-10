"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, User, Mail, Phone, MapPin, Briefcase, AlertCircle } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

const segments = ["Governo", "Indústria", "Agronegócio", "Construção Civil", "Varejo", "Saúde", "Educação", "Outros"];

export default function NewClientPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  // Form fields state
  const [companyName, setCompanyName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [segment, setSegment] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [address, setAddress] = useState({ cep: '', street: '', city: '', state: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");
    
    const cleanPhone = contactPhone.replace(/\D/g, '');
    const contactId = cleanPhone ? `${cleanPhone}@c.us` : `client_${Date.now()}@c.us`;

    try {
      await apiFetch("/v1/contacts", {
        method: "POST",
        bodyData: {
          contact_id: contactId,
          name: companyName,
          status: "Qualificado",
          email: contactEmail,
          phone: contactPhone,
          contact_person: contactName,
          segment: segment
        }
      });
      
      // Keep local storage updated as fallback
      const stored = typeof window !== 'undefined' ? localStorage.getItem('clients') : null;
      const clients = stored ? JSON.parse(stored) : [];
      clients.push({
        id: contactId,
        name: companyName,
        contact: contactName,
        email: contactEmail,
        phone: contactPhone,
        segment: segment,
        docs: 0
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('clients', JSON.stringify(clients));
      }
      
      router.push('/clients');
    } catch (err: any) {
      setError(err.message || "Erro ao salvar o cliente.");
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-3xl">
      <div className="flex items-center gap-4">
        <Link href="/clients" className="p-2 rounded-xl hover:bg-white border border-transparent hover:border-slate-200 text-slate-400 hover:text-[#0a192f] transition-all">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Novo Cliente</h1>
          <p className="text-slate-500 mt-1 font-medium">Preencha os dados da empresa para cadastrar.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados da Empresa */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]">
              <Building2 size={20} />
            </div>
            <h2 className="text-lg font-black text-[#0a192f]">Dados da Empresa</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Razão Social / Nome da Empresa *</label>
                <input
                  required
                  placeholder="Ex: Empresa XPTO Ltda."
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">CNPJ</label>
                <input
                  placeholder="00.000.000/0001-00"
                  value={cnpj}
                  onChange={e => setCnpj(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Segmento *</label>
                <select
                  required
                  value={segment}
                  onChange={e => setSegment(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all bg-white"
                >
                  <option value="">Selecione o segmento</option>
                  {segments.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>
          </div>
        </div>

        {/* Contato Principal */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]">
              <User size={20} />
            </div>
            <h2 className="text-lg font-black text-[#0a192f]">Contato Principal</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Nome do Responsável *</label>
                <div className="relative">
                  <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    placeholder="Nome completo"
                    value={contactName}
                    onChange={e => setContactName(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                  />
                </div>
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Cargo</label>
                <div className="relative">
                  <Briefcase size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input placeholder="Ex: Diretor de Operações" className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all" />
                </div>
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Telefone / WhatsApp *</label>
                <div className="relative">
                  <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    placeholder="(00) 90000-0000"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                  />
                </div>
            </div>
            <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">E-mail *</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    type="email"
                    placeholder="email@empresa.com.br"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                  />
                </div>
            </div>
          </div>
        </div>

        {/* Endereço */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]">
              <MapPin size={20} />
            </div>
            <h2 className="text-lg font-black text-[#0a192f]">Endereço</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">CEP</label>
                <input
                  placeholder="00000-000"
                  value={address.cep}
                  onChange={e => setAddress({ ...address, cep: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
            <div className="md:col-span-2 space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Endereço completo</label>
                <input
                  placeholder="Rua, número, bairro"
                  value={address.street}
                  onChange={e => setAddress({ ...address, street: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Cidade</label>
                <input
                  placeholder="Cidade"
                  value={address.city}
                  onChange={e => setAddress({ ...address, city: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-bold text-[#0a192f]">Estado</label>
                <input
                  placeholder="UF"
                  value={address.state}
                  onChange={e => setAddress({ ...address, state: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#b07d3b]/20 focus:border-[#b07d3b] transition-all"
                />
            </div>
          </div>
        </div>

        {/* Actions */}
          <div className="flex items-center gap-4 justify-end pb-8">
          <Link href="/clients" className="px-8 py-3 border-2 border-slate-200 text-slate-600 font-bold rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-all">
            Cancelar
          </Link>
          <button type="submit" disabled={isSaving} className="px-10 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 disabled:opacity-70 flex items-center gap-2">
            {isSaving ? (
              <><div className="w-4 h-4 border-2 border-[#d4a373] border-t-transparent rounded-full animate-spin" /> Salvando...</>
            ) : "Salvar Cliente"}
          </button>
        </div>
      </form>
    </div>
  );
}
