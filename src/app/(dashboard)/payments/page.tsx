"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Wallet,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  DollarSign,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

interface PaymentItem {
  id: number;
  contact_id: string;
  type: string;
  amount: number;
  status: string;
  created_at?: string;
}

interface ContactOption {
  id: number | string;
  contact_id?: string;
  name: string;
}

const formatBRL = (v: number) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const [contactId, setContactId] = useState("");
  const [type, setType] = useState("Entrada (50%)");
  const [amount, setAmount] = useState("");
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleMarkAsPaid = async (id: number) => {
    setMarkingId(id);
    setFeedback(null);
    try {
      await apiFetch(`/v1/payments/${id}/pay`, { method: "PATCH" });
      setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, status: "PAID" } : p)));
      setFeedback({ type: "ok", text: "Pagamento confirmado como Pago!" });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao confirmar pagamento.",
      });
    } finally {
      setMarkingId(null);
    }
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [payRes, contRes] = await Promise.allSettled([
        apiFetch<PaymentItem[]>("/v1/payments"),
        apiFetch<ContactOption[]>("/v1/contacts"),
      ]);
      if (payRes.status === "fulfilled" && Array.isArray(payRes.value)) {
        setPayments(payRes.value);
      }
      if (contRes.status === "fulfilled" && Array.isArray(contRes.value)) {
        setContacts(contRes.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactId || !amount || Number(amount) <= 0) {
      setFeedback({ type: "err", text: "Selecione o cliente e informe um valor válido." });
      return;
    }

    setIsCreating(true);
    setFeedback(null);
    try {
      const created = await apiFetch<PaymentItem>("/v1/payments", {
        method: "POST",
        bodyData: {
          contact_id: contactId,
          type,
          amount: Number(amount),
        },
      });
      setPayments((prev) => [created, ...prev]);
      setAmount("");
      setFeedback({ type: "ok", text: "Lançamento financeiro registrado com sucesso!" });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao registrar pagamento.",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const getContactName = (cid: string) => {
    const found = contacts.find((c) => String(c.contact_id || c.id) === String(cid));
    return found ? found.name : cid;
  };

  const totalAmount = payments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalPaid = payments
    .filter((p) => p.status === "PAID" || p.status === "PAGO")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalPending = payments
    .filter((p) => p.status === "PENDING" || p.status === "PENDENTE")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-3xl font-extrabold text-[#0a192f] tracking-tight flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-[#0a192f] text-[#d4a373]">
            <Wallet size={24} />
          </span>
          Financeiro & Pagamentos
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          Controle entradas, parcelas, mensalidades e recebimentos das propostas aprovadas.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-xl bg-[#0a192f]/5 text-[#0a192f]">
            <DollarSign size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Volume Total</p>
            <p className="text-xl font-black text-[#0a192f]">{formatBRL(totalAmount)}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Recebido</p>
            <p className="text-xl font-black text-emerald-700">{formatBRL(totalPaid)}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
            <Clock size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pendente</p>
            <p className="text-xl font-black text-amber-700">{formatBRL(totalPending)}</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-2xl text-xs font-bold ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Novo Lançamento */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit"
        >
          <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
            Novo Lançamento
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Cliente *</label>
            <select
              required
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
            >
              <option value="">Selecione um cliente...</option>
              {contacts.map((c) => (
                <option key={c.id} value={String(c.contact_id || c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Tipo *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
            >
              <option value="Entrada (50%)">Entrada (50%)</option>
              <option value="Saldo Final (50%)">Saldo Final (50%)</option>
              <option value="Pagamento Integral">Pagamento Integral</option>
              <option value="Parcela">Parcela</option>
              <option value="Mensalidade">Mensalidade</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Valor (R$) *</label>
            <input
              type="number"
              min={0.01}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
            />
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-md"
          >
            {isCreating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Registrar Lançamento
          </button>
        </form>

        {/* Tabela */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-sm font-black text-[#0a192f] uppercase tracking-wider">
              Histórico de Pagamentos ({payments.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] text-slate-400 uppercase">
                  <th className="px-5 py-3 text-left">Cliente</th>
                  <th className="px-5 py-3 text-left">Tipo</th>
                  <th className="px-5 py-3 text-right">Valor</th>
                  <th className="px-5 py-3 text-left">Data</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Carregando lançamentos...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Nenhum pagamento registrado ainda.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#fdfbf7]">
                      <td className="px-5 py-3.5 font-bold text-[#0a192f]">
                        {getContactName(p.contact_id)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{p.type}</td>
                      <td className="px-5 py-3.5 text-right font-black text-[#0a192f]">
                        {formatBRL(p.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString("pt-BR") : "-"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            p.status === "PAID" || p.status === "PAGO"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {p.status === "PAID" ? "Pago" : p.status === "PENDING" ? "Pendente" : p.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {p.status !== "PAID" && p.status !== "PAGO" ? (
                          <button
                            type="button"
                            disabled={markingId === p.id}
                            onClick={() => handleMarkAsPaid(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                          >
                            {markingId === p.id ? "..." : "Confirmar Pago"}
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold text-emerald-600">Quitado</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
