"use client";

import Link from "next/link";
import { Plus, Search, Building2, Phone, Mail, MoreHorizontal, AlertCircle, X, FileText, Users, Upload, CheckCircle2, Loader2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";

const segmentColors: Record<string, string> = {
  "Governo": "bg-blue-50 text-blue-700 border border-blue-200",
  "Indústria": "bg-orange-50 text-orange-700 border border-orange-200",
  "Agronegócio": "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Construção Civil": "bg-amber-50 text-amber-700 border border-amber-200",
  "Varejo": "bg-purple-50 text-purple-700 border border-purple-200",
};

// Safe date formatting helper to avoid runtime exceptions for malformed or missing timestamps
function formatDate(dateStr: any): string {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";
    return d.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  } catch (e) {
    return "N/A";
  }
}

export default function ClientsPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedClient, setSelectedClient] = useState<any | null>(null);

  // Client Edit & Delete states
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSegment, setEditSegment] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [errorEdit, setErrorEdit] = useState("");
  const [isDeletingClient, setIsDeletingClient] = useState(false);

  // Importação do Vellia CRM (CSV: vellia_leads_export.csv)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isImportingCrm, setIsImportingCrm] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const parseCsvLine = (line: string, delimiter: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleImportVelliaCrmCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingCrm(true);
    setImportFeedback(null);

    try {
      const rawText = (await file.text()).replace(/^\uFEFF/, "");
      const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        setImportFeedback({ type: "err", text: "Arquivo CSV vazio ou sem registros." });
        return;
      }

      const delimiter = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
      const headers = parseCsvLine(lines[0], delimiter).map((h) =>
        h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      );

      const idxCompany = headers.findIndex((h) => h.includes("empresa") || h.includes("nome"));
      const idxContact = headers.findIndex((h) => h.includes("contato"));
      const idxEmail = headers.findIndex((h) => h.includes("email") || h.includes("e-mail"));
      const idxPhone = headers.findIndex((h) => h.includes("telefone") || h.includes("whatsapp") || h.includes("celular"));
      const idxSegment = headers.findIndex((h) => h.includes("segmento"));

      const existingKeys = new Set(
        clients.map((c) => `${(c.name || "").toLowerCase()}|${(c.email || "").toLowerCase()}`)
      );

      let imported = 0;
      let skipped = 0;
      const newlyAdded: any[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i], delimiter);
        const name = (idxCompany >= 0 ? cols[idxCompany] : cols[1]) || "";
        const contact_person = (idxContact >= 0 ? cols[idxContact] : cols[2]) || "";
        const email = (idxEmail >= 0 ? cols[idxEmail] : cols[3]) || "";
        const phone = (idxPhone >= 0 ? cols[idxPhone] : cols[4]) || "";
        const segment = (idxSegment >= 0 ? cols[idxSegment] : cols[7]) || "Outros";

        if (!name.trim()) continue;
        const key = `${name.trim().toLowerCase()}|${email.trim().toLowerCase()}`;
        if (existingKeys.has(key)) {
          skipped++;
          continue;
        }

        const cleanPhone = phone.replace(/\D/g, "");
        const contact_id = cleanPhone || `crm_${Date.now()}_${i}`;

        try {
          const created = await apiFetch<any>("/v1/contacts", {
            method: "POST",
            bodyData: {
              name: name.trim(),
              contact_person: contact_person.trim(),
              email: email.trim(),
              phone: phone.trim(),
              contact_id,
              segment: segment.trim() || "Outros",
            },
          });
          existingKeys.add(key);
          imported++;
          newlyAdded.push({
            id: String(created.id || Date.now() + i),
            contact_id: created.contact_id || contact_id,
            name: name.trim(),
            contact: contact_person.trim() || "Não informado",
            email: email.trim() || "Não informado",
            phone: phone.trim() || "Não informado",
            segment: segment.trim() || "Outros",
            docs: 0,
            documentsList: [],
          });
        } catch {
          skipped++;
        }
      }

      if (newlyAdded.length > 0) {
        setClients((prev) => [...newlyAdded, ...prev]);
      }

      setImportFeedback({
        type: "ok",
        text: `Sincronização concluída: ${imported} cliente(s) importado(s) do Vellia CRM${skipped > 0 ? ` (${skipped} já existente(s) ignorado(s))` : ""}.`,
      });
    } catch (err: any) {
      setImportFeedback({
        type: "err",
        text: err?.message || "Erro ao importar arquivo do Vellia CRM.",
      });
    } finally {
      setIsImportingCrm(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setError("");
      try {
        const [contactsData, docsData] = await Promise.all([
          apiFetch<any[]>("/v1/contacts"),
          apiFetch<any[]>("/v1/documents"),
        ]);
        
        const mappedClients = contactsData.map(c => {
          const clientDocs = docsData.filter(d => {
            try {
              const content = JSON.parse(d.content);
              const docClientId = content.clientId || (content.details && content.details.clientId);
              return String(docClientId) === String(c.id);
            } catch (e) {
              return false;
            }
          });
          
          return {
            id: String(c.id),
            contact_id: c.contact_id,
            name: c.name,
            contact: c.contact_person || "Não informado",
            email: c.email || "Não informado",
            phone: c.phone || c.contact_id || "Não informado",
            segment: c.segment || "Outros",
            docs: clientDocs.length,
            documentsList: clientDocs.map(d => {
              let parsedContent = {};
              try {
                parsedContent = JSON.parse(d.content);
              } catch (e) {}
              return {
                id: d.id,
                title: d.title || "Documento Sem Título",
                created_at: d.created_at,
                content: parsedContent,
              };
            }),
          };
        });
        
        setClients(mappedClients);
        
        // If there was a previously selected client, refresh its details
        if (selectedClient) {
          const updatedSelected = mappedClients.find(c => c.id === selectedClient.id);
          if (updatedSelected) {
            setSelectedClient(updatedSelected);
          }
        } else if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const paramId = params.get('id');
          const paramContactId = params.get('contactId');
          if (paramId || paramContactId) {
            const clientToSelect = mappedClients.find(c => 
              (paramId && String(c.id) === String(paramId)) || 
              (paramContactId && String(c.contact_id) === String(paramContactId))
            );
            if (clientToSelect) {
              setSelectedClient(clientToSelect);
            }
          }
        }
      } catch (err: any) {
        setError("Erro ao conectar ao servidor. Carregando dados locais...");
        const stored = typeof window !== 'undefined' ? localStorage.getItem('clients') : null;
        if (stored) {
          setClients(JSON.parse(stored));
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveEdit = async () => {
    if (!editName.trim()) {
      setErrorEdit("O nome da empresa é obrigatório.");
      return;
    }
    
    setIsSavingEdit(true);
    setErrorEdit("");
    try {
      await apiFetch(`/v1/contacts/${selectedClient.contact_id}`, {
        method: "PUT",
        bodyData: {
          name: editName,
          contact_person: editContact,
          email: editEmail,
          phone: editPhone,
          segment: editSegment,
        },
      });

      const updatedClient = {
        ...selectedClient,
        name: editName,
        contact: editContact || "Não informado",
        email: editEmail || "Não informado",
        phone: editPhone || "Não informado",
        segment: editSegment,
      };

      setClients(prev => prev.map(c => c.id === selectedClient.id ? updatedClient : c));
      setSelectedClient(updatedClient);
      setIsEditing(false);
    } catch (err: any) {
      setErrorEdit(err.message || "Erro ao salvar as alterações.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!confirm(`Tem certeza de que deseja excluir o cliente "${selectedClient.name}"? Esta ação não pode ser desfeita.`)) {
      return;
    }
    
    setIsDeletingClient(true);
    try {
      await apiFetch(`/v1/contacts/${selectedClient.contact_id}`, {
        method: "DELETE",
      });

      setClients(prev => prev.filter(c => c.id !== selectedClient.id));
      setSelectedClient(null);
      setIsEditing(false);
    } catch (err: any) {
      alert(err.message || "Erro ao excluir o cliente.");
    } finally {
      setIsDeletingClient(false);
    }
  };

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.contact.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {importFeedback && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
            importFeedback.type === "ok"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
              : "bg-red-50 border border-red-200 text-red-700"
          }`}
        >
          {importFeedback.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{importFeedback.text}</span>
        </div>
      )}
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Clientes</h1>
          <p className="text-slate-500 mt-1 font-medium">{clients.length} clientes cadastrados no sistema.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportVelliaCrmCsv}
            className="hidden"
          />
          <button
            type="button"
            disabled={isImportingCrm}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-5 py-3 bg-white text-[#0a192f] border border-slate-200 font-bold rounded-xl hover:bg-slate-50 hover:border-[#0a192f] transition-all text-sm cursor-pointer disabled:opacity-50"
            title="Importe o arquivo vellia_leads_export.csv exportado do Vellia CRM"
          >
            {isImportingCrm ? <Loader2 size={17} className="animate-spin" /> : <Upload size={17} />}
            {isImportingCrm ? "Sincronizando..." : "Importar do Vellia CRM (CSV)"}
          </button>
          <Link
            href="/clients/new"
            className="flex items-center gap-2 px-6 py-3 bg-[#0a192f] text-[#d4a373] font-bold rounded-xl hover:bg-[#13233e] transition-all shadow-lg shadow-[#0a192f]/10 text-sm"
          >
            <Plus size={18} />
            Novo Cliente
          </Link>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200 w-full max-w-md shadow-sm">
        <Search size={18} className="text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por nome ou contato..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-transparent border-none focus:outline-none text-sm font-medium text-slate-700 placeholder:text-slate-400"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Empresa</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Contato</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Segmento</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Documentos</th>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.map((client) => (
              <tr 
                key={client.id} 
                className="hover:bg-[#fdfbf7] transition-colors cursor-pointer"
                onClick={() => setSelectedClient(client)}
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#0a192f] text-[#d4a373] font-black text-xs flex items-center justify-center shadow-sm">
                      {client.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-bold text-[#0a192f]">{client.name}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <p className="font-semibold text-slate-700">{client.contact}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-xs text-slate-400 font-medium">
                      <Mail size={11} /> {client.email}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-400 font-medium mt-0.5">
                    <Phone size={11} /> {client.phone}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${segmentColors[client.segment] || 'bg-slate-100 text-slate-600'}`}>
                    {client.segment}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-[#0a192f]">{client.docs}</span>
                    <span className="text-xs text-slate-400 font-medium">docs</span>
                  </div>
                </td>
                <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <Link href={`/documents/new?clientId=${client.id}`} className="px-4 py-1.5 text-xs font-bold bg-[#0a192f] text-[#d4a373] rounded-lg hover:bg-[#13233e] transition-all">
                      Nova Proposta
                    </Link>
                    <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-all">
                      <MoreHorizontal size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-16 text-center text-slate-400 font-medium">
            <Building2 className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            Nenhum cliente encontrado.
          </div>
        )}
      </div>

      {/* Drawer Overlay Backdrop */}
      {selectedClient && (
        <div 
          className="fixed inset-0 bg-slate-950/20 backdrop-blur-xs z-40 transition-opacity duration-300"
          onClick={() => { setSelectedClient(null); setIsEditing(false); setErrorEdit(""); }}
        />
      )}

      {/* Sliding Drawer Panel */}
      <div 
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl border-l border-slate-100 z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          selectedClient ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {selectedClient && (
          <>
            {/* Drawer Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#0a192f] text-[#d4a373] font-black text-xs flex items-center justify-center shadow-sm">
                  {selectedClient.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-extrabold text-[#0a192f] text-base leading-tight">{selectedClient.name}</h3>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${segmentColors[selectedClient.segment] || 'bg-slate-100 text-slate-600'}`}>
                    {selectedClient.segment}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => { setSelectedClient(null); setIsEditing(false); setErrorEdit(""); }}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Registration Info */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Informações de Cadastro</h4>
                  <div className="flex items-center gap-3">
                    {isEditing ? (
                      <>
                        <button 
                          type="button" 
                          onClick={handleSaveEdit}
                          className="text-xs font-black text-emerald-600 hover:text-emerald-700 transition-colors flex items-center gap-1 cursor-pointer"
                          disabled={isSavingEdit}
                        >
                          {isSavingEdit ? "Salvando..." : "Salvar"}
                        </button>
                        <button 
                          type="button" 
                          onClick={() => { setIsEditing(false); setErrorEdit(""); }}
                          className="text-xs font-black text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button 
                          type="button" 
                          onClick={() => {
                            setIsEditing(true);
                            setEditName(selectedClient.name);
                            setEditContact(selectedClient.contact === "Não informado" ? "" : selectedClient.contact);
                            setEditEmail(selectedClient.email === "Não informado" ? "" : selectedClient.email);
                            setEditPhone(selectedClient.phone === "Não informado" ? "" : selectedClient.phone);
                            setEditSegment(selectedClient.segment);
                          }}
                          className="text-xs font-black text-[#b07d3b] hover:text-[#0a192f] transition-colors cursor-pointer"
                        >
                          Editar
                        </button>
                        <button 
                          type="button" 
                          onClick={handleDeleteClient}
                          className="text-xs font-black text-red-500 hover:text-red-700 transition-colors cursor-pointer"
                          disabled={isDeletingClient}
                        >
                          Excluir
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="bg-[#fcfaf7] border border-[#e9e4df]/60 rounded-2xl p-4.5 space-y-3.5 shadow-xs">
                    {errorEdit && (
                      <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                        {errorEdit}
                      </div>
                    )}
                    <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Nome da Empresa *</label>
                      <input 
                        type="text" 
                        value={editName} 
                        onChange={(e) => setEditName(e.target.value)} 
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Contato Principal</label>
                      <input 
                        type="text" 
                        value={editContact} 
                        onChange={(e) => setEditContact(e.target.value)} 
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">E-mail</label>
                      <input 
                        type="email" 
                        value={editEmail} 
                        onChange={(e) => setEditEmail(e.target.value)} 
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Telefone / WhatsApp</label>
                      <input 
                        type="text" 
                        value={editPhone} 
                        onChange={(e) => setEditPhone(e.target.value)} 
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Segmento</label>
                      <select 
                        value={editSegment} 
                        onChange={(e) => setEditSegment(e.target.value)} 
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                      >
                        <option value="Outros">Outros</option>
                        <option value="Governo">Governo</option>
                        <option value="Indústria">Indústria</option>
                        <option value="Agronegócio">Agronegócio</option>
                        <option value="Construção Civil">Construção Civil</option>
                        <option value="Varejo">Varejo</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#fcfaf7] border border-[#e9e4df]/60 rounded-2xl p-4.5 space-y-3.5 shadow-xs animate-in fade-in">
                    <div className="flex items-start gap-3">
                      <Users size={16} className="text-[#b07d3b] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contato Principal</p>
                        <p className="text-sm font-semibold text-slate-700 mt-0.5">{selectedClient.contact}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-3">
                      <Mail size={16} className="text-[#b07d3b] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">E-mail</p>
                        <a href={`mailto:${selectedClient.email}`} className="text-sm font-semibold text-slate-700 hover:text-[#b07d3b] hover:underline mt-0.5 block">
                          {selectedClient.email}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Phone size={16} className="text-[#b07d3b] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Telefone / WhatsApp</p>
                        <a href={`tel:${selectedClient.phone}`} className="text-sm font-semibold text-slate-700 hover:text-[#b07d3b] hover:underline mt-0.5 block">
                          {selectedClient.phone}
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Proposals History */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Histórico de Propostas</h4>
                  <span className="text-xs font-black bg-[#0a192f] text-[#d4a373] px-2 py-0.5 rounded-md">
                    {selectedClient.documentsList.length}
                  </span>
                </div>

                {selectedClient.documentsList.length === 0 ? (
                  <div className="text-center p-8 bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-slate-400 text-xs font-semibold">
                    Nenhuma proposta gerada para este cliente.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedClient.documentsList.map((doc: any) => (
                      <div key={doc.id} className="p-3.5 bg-white border border-slate-100 hover:border-[#dfba73]/40 rounded-xl shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
                        <div className="min-w-0 flex-1 pr-3">
                          <p className="text-xs font-bold text-slate-800 truncate">{doc.title}</p>
                          <span className="text-[10px] text-slate-400 font-semibold mt-0.5 block">
                            {formatDate(doc.created_at)}
                          </span>
                        </div>
                        <Link 
                          href={`/documents/${doc.id}`}
                          className="px-3 py-1 bg-slate-50 border border-slate-200 text-[#0a192f] hover:bg-[#0a192f] hover:text-[#d4a373] hover:border-transparent text-[10px] font-bold rounded-lg transition-all shrink-0"
                        >
                          Visualizar
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
              <Link 
                href={`/documents/new?clientId=${selectedClient.id}`}
                className="flex-1 py-3 bg-[#0a192f] hover:bg-[#13233e] text-[#d4a373] font-bold text-center text-xs tracking-wider uppercase rounded-xl transition-all shadow-md shadow-[#0a192f]/10"
              >
                Nova Proposta
              </Link>
              <button 
                onClick={() => { setSelectedClient(null); setIsEditing(false); setErrorEdit(""); }}
                className="px-4 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs tracking-wider uppercase rounded-xl transition-all"
              >
                Fechar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
