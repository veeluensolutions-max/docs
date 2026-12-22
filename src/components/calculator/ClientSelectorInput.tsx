"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

export interface SelectedClientMeta {
  id?: string;
  name: string;
  phone?: string;
  email?: string;
  contact_person?: string;
}

interface ClientSelectorInputProps {
  value: string;
  onChange: (name: string, meta?: SelectedClientMeta) => void;
  placeholder?: string;
}

export function ClientSelectorInput({
  value,
  onChange,
  placeholder = "Digite ou selecione um cliente cadastrado",
}: ClientSelectorInputProps) {
  const [contacts, setContacts] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<any[]>("/v1/contacts")
      .then((data) => {
        if (Array.isArray(data)) setContacts(data);
      })
      .catch(() => {});
  }, []);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    if (!selectedId) return;
    const found = contacts.find((c) => String(c.id) === selectedId);
    if (found) {
      onChange(found.name || "", {
        id: String(found.id),
        name: found.name || "",
        phone: found.phone || found.contact_id || "",
        email: found.email || "",
        contact_person: found.contact_person || "",
      });
    }
  };

  return (
    <div className="space-y-1.5">
      {contacts.length > 0 && (
        <select
          aria-label="Selecionar cliente cadastrado"
          onChange={handleSelectChange}
          defaultValue=""
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-[#fdfbf7] text-[#0a192f]"
        >
          <option value="">Selecionar cliente cadastrado ({contacts.length})...</option>
          {contacts.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name} {c.phone ? `— ${c.phone}` : ""}
            </option>
          ))}
        </select>
      )}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
      />
    </div>
  );
}
