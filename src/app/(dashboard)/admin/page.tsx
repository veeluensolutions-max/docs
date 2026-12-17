"use client";

import { useState, useEffect } from "react";
import { Plus, Users, Shield, ShieldAlert, Key, Mail, Trash2, AlertCircle, RefreshCw, Edit3, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useNotifications } from "@/components/notifications/NotificationContext";

export default function AdminPage() {
  const router = useRouter();
  const { socket } = useNotifications();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(true);

  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Create user form state
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [roleInput, setRoleInput] = useState("user");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editRole, setEditRole] = useState("user");
  const [editPassword, setEditPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  const handleOpenEdit = (user: any) => {
    setEditingUser(user);
    setEditRole(user.role || "user");
    setEditPassword("");
    setEditError("");
    setEditSuccess("");
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setIsUpdating(true);
    setEditError("");
    setEditSuccess("");

    try {
      const payload: { role?: string; password?: string } = {};
      if (editingUser.email !== "admin@veeluen.ai") {
        payload.role = editRole;
      }
      if (editPassword.trim()) {
        payload.password = editPassword.trim();
      }

      if (!payload.role && !payload.password) {
        setEditError("Informe uma nova senha para atualizar.");
        setIsUpdating(false);
        return;
      }

      await apiFetch(`/api/admin/users/${editingUser.id}`, {
        method: "PUT",
        bodyData: payload,
      });

      setEditSuccess("Funcionário atualizado com sucesso!");
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id ? { ...u, role: payload.role || u.role } : u
        )
      );
      setTimeout(() => {
        setEditingUser(null);
      }, 900);
    } catch (err: any) {
      setEditError(err?.message || "Erro ao atualizar funcionário.");
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRole = localStorage.getItem("user-role");
      if (storedRole !== "admin") {
        router.push("/dashboard");
      } else {
        setIsAdmin(true);
        setIsCheckingAdmin(false);
        loadUsers();
      }
    }
  }, []);

  useEffect(() => {
    if (!socket) return;
    
    const handleWhatsappStatusChange = (data: { clientId: string, status: string }) => {
      setUsers(prev => prev.map(u => 
        u.email === data.clientId 
          ? { ...u, whatsappStatus: data.status } 
          : u
      ));
    };

    socket.on('whatsapp_status_change', handleWhatsappStatusChange);
    
    return () => {
      socket.off('whatsapp_status_change', handleWhatsappStatusChange);
    };
  }, [socket]);

  async function loadUsers() {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiFetch<any[]>("/api/admin/users");
      setUsers(response);
    } catch (err: any) {
      setError(err.message || "Erro ao carregar lista de funcionários.");
    } finally {
      setIsLoading(false);
    }
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) {
      setCreateError("E-mail e senha são obrigatórios.");
      return;
    }

    setIsCreating(true);
    setCreateError("");
    setCreateSuccess("");
    try {
      const response = await apiFetch("/api/admin/users", {
        method: "POST",
        bodyData: {
          email: emailInput,
          password: passwordInput,
          role: roleInput,
        },
      });

      if (response && response.status === "ok") {
        setCreateSuccess("Funcionário cadastrado com sucesso!");
        setEmailInput("");
        setPasswordInput("");
        setRoleInput("user");
        loadUsers();
      } else {
        setCreateError("Erro ao cadastrar funcionário.");
      }
    } catch (err: any) {
      setCreateError(err.message || "Erro ao cadastrar funcionário.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteUser = async (userId: number, userEmail: string) => {
    if (!confirm(`Tem certeza de que deseja excluir o funcionário "${userEmail}"? Todos os seus dados serão apagados definitivamente.`)) {
      return;
    }

    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      });
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (err: any) {
      alert(err.message || "Erro ao excluir funcionário.");
    }
  };

  if (isCheckingAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-[#0a192f] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm">Verificando permissões de administrador...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return null; // Redirecting in useEffect
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-[#0a192f] tracking-tight">Funcionários</h1>
          <p className="text-slate-500 mt-1 font-medium">Gerencie os acessos dos funcionários e administradores do sistema.</p>
        </div>
        <button
          onClick={loadUsers}
          className="flex items-center gap-2 p-2 bg-white hover:bg-slate-50 text-slate-500 rounded-xl border border-slate-200 shadow-sm transition-all"
          title="Recarregar lista"
        >
          <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
        </button>
      </div>

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Users List Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">E-mail</th>
                  <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Cargo</th>
                  <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">Desempenho</th>
                  <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-wider">WhatsApp</th>
                  <th className="px-6 py-4 text-right text-xs font-black text-slate-400 uppercase tracking-wider">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center text-slate-400 font-medium">
                      <div className="w-6 h-6 border-2 border-[#0a192f] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                      Carregando funcionários...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center text-slate-400 font-medium">
                      <Users className="mx-auto h-8 w-8 text-slate-300 mb-3" />
                      Nenhum funcionário cadastrado.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#fdfbf7] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 text-[#0a192f] flex items-center justify-center font-bold text-xs">
                            {u.email.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-700">{u.email}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          u.role === 'admin' 
                            ? 'bg-amber-50 text-amber-700 border border-amber-200' 
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {u.role === 'admin' ? <Shield size={12} /> : <Users size={12} />}
                          {u.role === 'admin' ? 'Administrador' : 'Vendedora'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-extrabold text-[#0a192f]">
                            {u.proposalsCount || 0} {(u.proposalsCount || 0) === 1 ? 'proposta' : 'propostas'}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-600">
                            {u.approvedCount || 0} {(u.approvedCount || 0) === 1 ? 'aprovada' : 'aprovadas'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                          u.whatsappStatus === 'CONNECTED' 
                            ? 'bg-emerald-500' 
                            : u.whatsappStatus === 'INITIALIZING' || u.whatsappStatus === 'QR_READY' || u.whatsappStatus === 'STARTING'
                            ? 'bg-amber-400' 
                            : 'bg-slate-300'
                        }`} />
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          {u.whatsappStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            className="p-2 text-slate-400 hover:text-[#0a192f] hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                            title="Editar cargo ou resetar senha"
                          >
                            <Edit3 size={16} />
                          </button>
                          {u.email !== 'admin@veeluen.ai' ? (
                            <button
                              onClick={() => handleDeleteUser(u.id, u.email)}
                              className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                              title="Remover Funcionário"
                            >
                              <Trash2 size={16} />
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider px-2">Master</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create User Form Column */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#fdfbf7] border border-[#b07d3b]/20 rounded-lg text-[#b07d3b]">
                <ShieldAlert size={20} />
              </div>
              <h2 className="text-lg font-black text-[#0a192f]">Cadastrar Funcionário</h2>
            </div>

            {createError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            {createSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold">
                {createSuccess}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0a192f] block">E-mail de Acesso *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail size={14} />
                  </div>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="funcionario@veeluen.ai"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0a192f] block">Senha Provisória *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Key size={14} />
                  </div>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0a192f] block">Cargo / Nível de Acesso *</label>
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] focus:ring-2 focus:ring-[#b07d3b]/10 bg-white"
                >
                  <option value="user">Vendedora (Apenas gera propostas)</option>
                  <option value="admin">Administrador (Pode editar, excluir e aprovar)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-3 bg-[#0a192f] hover:bg-[#13233e] text-[#d4a373] font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#0a192f]/10 mt-2 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isCreating ? (
                  <div className="w-4 h-4 border-2 border-[#d4a373] border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Plus size={16} />
                    Cadastrar
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a192f]/60 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h3 className="font-black text-[#0a192f] text-base">Editar Funcionário</h3>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              {editSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold">
                  {editSuccess}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0a192f] block">Cargo / Nível de Acesso</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  disabled={editingUser.email === "admin@veeluen.ai"}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="user">Vendedora (Apenas gera propostas)</option>
                  <option value="admin">Administrador (Pode editar, excluir e aprovar)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0a192f] block">
                  Nova Senha (deixe em branco para manter a atual)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Key size={14} />
                  </div>
                  <input
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Digite a nova senha..."
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#b07d3b] bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0a192f] text-[#d4a373] hover:bg-[#13233e] disabled:opacity-50 cursor-pointer"
                >
                  {isUpdating ? "Salvando..." : "Salvar Alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
