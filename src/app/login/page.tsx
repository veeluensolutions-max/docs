"use client";

import { useState } from "react";
import "./login.css";
import ThemeToggle from "../../components/ui/ThemeToggle";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Lock, Mail, Eye, EyeOff, FileText, Shield, Users, BarChart3, AlertCircle } from "lucide-react";
import { apiFetch, setClientId, setUserRole } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setError("");
    setIsLoading(true);
    try {
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        bodyData: { email: loginEmail, password: loginPassword },
      });
      if (response && response.status === "ok") {
        setClientId(response.email);
        setUserRole(response.role || "user");
        router.push("/dashboard");
      } else {
        setError("Erro desconhecido ao fazer login.");
        setIsLoading(false);
      }
    } catch (err: any) {
      setError(err.message || "Credenciais inválidas ou erro de conexão.");
      setIsLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  const handleQuickAccess = (selectedEmail: string, selectedPassword: string) => {
    setEmail(selectedEmail);
    setPassword(selectedPassword);
    performLogin(selectedEmail, selectedPassword);
  };

  return (
    <div className="min-h-screen flex bg-[#faf8f6] font-sans relative overflow-hidden login-split">
      <ThemeToggle className="absolute top-4 right-4 z-30" />

      {/* Left Side - Info/Branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-16 relative overflow-hidden bg-[#faf8f6] border-r border-[#b07d3b]/10 bg-dots login-left-panel">
        
        {/* Top Right Golden Wedge / Fold */}
        <div className="absolute top-0 right-0 w-[140px] h-[100px] pointer-events-none z-20">
          <svg width="100%" height="100%" viewBox="0 0 140 100" preserveAspectRatio="none" className="filter drop-shadow-[-2px_4px_8px_rgba(0,0,0,0.12)]">
            <defs>
              <linearGradient id="gold-metallic" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8c611f" />
                <stop offset="20%" stopColor="#dfba73" />
                <stop offset="40%" stopColor="#f5e0a8" />
                <stop offset="65%" stopColor="#b88d3d" />
                <stop offset="85%" stopColor="#f2dc9b" />
                <stop offset="100%" stopColor="#6e4914" />
              </linearGradient>
            </defs>
            <polygon points="140,0 70,0 140,75" fill="url(#gold-metallic)" />
            <polygon points="140,0 72,0 140,72" fill="#000000" opacity="0.08" />
            <polygon points="140,0 71,0 140,74" fill="#ffffff" opacity="0.12" />
          </svg>
        </div>

        {/* Faint elegant topography lines overlay */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none z-0" xmlns="http://www.w3.org/2000/svg">
          <path d="M-100,150 C200,80 400,280 800,150" fill="none" stroke="#b07d3b" strokeWidth="1.5" />
          <path d="M-100,250 C200,180 400,380 800,250" fill="none" stroke="#b07d3b" strokeWidth="1.5" />
          <path d="M-100,350 C200,280 400,480 800,350" fill="none" stroke="#b07d3b" strokeWidth="1.5" />
          <path d="M-100,450 C200,380 400,580 800,450" fill="none" stroke="#b07d3b" strokeWidth="1.5" />
          <path d="M-100,550 C200,480 400,680 800,550" fill="none" stroke="#b07d3b" strokeWidth="1.5" />
        </svg>

        {/* Top Logo */}
        <div className="relative z-10 flex items-center mb-8">
          <Image 
            src="/logo.png" 
            alt="Veeluen Solutions Logo" 
            width={220} 
            height={55} 
            quality={100} 
            priority 
            className="object-contain" 
          />
        </div>

        {/* Center Content */}
        <div className="relative z-10 max-w-lg w-full my-auto space-y-8">
          <div>
            <h1 className="text-5xl font-black text-[#0f172a] tracking-tight leading-none">
              Veeluen Docs
            </h1>
            <p className="text-base text-slate-500 font-semibold mt-3">
              Sistema para propostas e relatórios técnicos
            </p>
          </div>

          {/* Separator line with diamond */}
          <div className="flex items-center gap-3 w-full max-w-[240px]">
            <div className="w-2.5 h-2.5 rotate-45 bg-[#b58348] shrink-0"></div>
            <div className="h-[1.5px] bg-gradient-to-r from-[#dfba73] to-transparent flex-1"></div>
          </div>

          {/* Feature Highlight Box */}
          <div className="flex items-start gap-5 p-7 bg-white rounded-3xl border border-[#e2e8f0]/40 shadow-[0_12px_30px_rgba(0,0,0,0.02)] max-w-md float-hover transition-all-custom">
            <div className="p-4 bg-[#fdfbf9] text-[#b07d3b] rounded-2xl border border-[#dfba73]/25 shadow-sm shrink-0 flex items-center justify-center">
              <FileText size={24} strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0f172a] mb-1.5 leading-snug">
                Gerencie propostas, orçamentos e relatórios com agilidade
              </h3>
              <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                Centralize informações, colabore com sua equipe e entregue resultados com mais eficiência e segurança.
              </p>
            </div>
          </div>

          {/* Grid list of resources */}
          <div className="grid grid-cols-3 gap-6 w-full max-w-xl">
            {/* Seguro */}
            <div className="flex gap-3 items-start">
              <div className="p-3 bg-white border border-[#dfba73]/10 rounded-2xl text-[#b07d3b] shadow-sm shrink-0 flex items-center justify-center">
                <Shield size={20} strokeWidth={1.5} />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-[#0f172a]">Seguro</h4>
                <p className="text-[10px] text-slate-400 font-semibold leading-snug mt-1">Seus dados protegidos com criptografia</p>
              </div>
            </div>

            {/* Colaborativo */}
            <div className="flex gap-3 items-start">
              <div className="p-3 bg-white border border-[#dfba73]/10 rounded-2xl text-[#b07d3b] shadow-sm shrink-0 flex items-center justify-center">
                <Users size={20} strokeWidth={1.5} />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-[#0f172a]">Colaborativo</h4>
                <p className="text-[10px] text-slate-400 font-semibold leading-snug mt-1">Trabalho em equipe de forma simples</p>
              </div>
            </div>

            {/* Produtivo */}
            <div className="flex gap-3 items-start">
              <div className="p-3 bg-white border border-[#dfba73]/10 rounded-2xl text-[#b07d3b] shadow-sm shrink-0 flex items-center justify-center">
                <BarChart3 size={20} strokeWidth={1.5} />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-[#0f172a]">Produtivo</h4>
                <p className="text-[10px] text-slate-400 font-semibold leading-snug mt-1">Mais agilidade do início à entrega final</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info & dot pattern */}
        <div className="relative z-10 flex items-center justify-between mt-8">
          <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold">
            <Shield size={12} className="text-slate-400" />
            <span>Veeluen Solutions • Todos os direitos reservados</span>
          </div>
          
          {/* Dot pattern */}
          <div className="grid grid-cols-4 gap-1.5 opacity-60">
            {Array.from({ length: 16 }).map((_, i) => (
              <div key={i} className="w-1.5 h-1.5 rounded-full bg-[#b07d3b]/60" />
            ))}
          </div>
        </div>
      </div>

      {/* Right Side - Login Form (Deep warm bronze/gold background) */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-16 bg-gradient-to-br from-[#523820] to-[#2f1f10] relative overflow-hidden login-right-panel">
        
        {/* Faint elegant topography lines in dark gold/white background */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.045] pointer-events-none z-0" xmlns="http://www.w3.org/2000/svg">
          <path d="M-100,200 C300,320 150,550 800,420" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          <path d="M-100,300 C300,420 150,650 800,520" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          <path d="M-100,400 C300,520 150,750 800,620" fill="none" stroke="#ffffff" strokeWidth="1.5" />
        </svg>

        {/* Space on top for alignment */}
        <div className="hidden lg:block h-8"></div>

        {/* Floating Login Card */}
        <div className="w-full max-w-[460px] bg-white p-12 rounded-[3rem] shadow-[0_20px_50px_rgba(0,0,0,0.22)] relative z-10 border border-white/10 mx-auto my-auto transition-all-custom">
          
          <div className="text-center mb-8">
            <span className="text-[#b58348] text-xs font-black uppercase tracking-widest block">Bem-vindo de volta</span>
            <h1 className="text-3xl font-black text-[#0f172a] mt-1.5 tracking-tight">Entrar</h1>
            <p className="text-xs font-bold text-slate-400 mt-1">Acesse sua conta para continuar</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">E-mail</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4.5 flex items-center pointer-events-none text-slate-400">
                  <Mail size={16} strokeWidth={2} />
                </div>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@veeluen.ai"
                  className="w-full pl-12 pr-4 py-3.5 bg-[#fbf9f6] border border-[#e9e4df] rounded-2xl text-sm font-semibold text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#b07d3b] focus:ring-4 focus:ring-[#b07d3b]/10 transition-all input-field"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Senha</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4.5 flex items-center pointer-events-none text-slate-400">
                  <Lock size={16} strokeWidth={2} />
                </div>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-12 pr-12 py-3.5 bg-[#fbf9f6] border border-[#e9e4df] rounded-2xl text-sm font-semibold text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:border-[#b07d3b] focus:ring-4 focus:ring-[#b07d3b]/10 transition-all input-field"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Checkbox and Reset Link */}
            <div className="flex items-center justify-between mt-4">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-400">
                <input 
                  type="checkbox" 
                  className="w-4 h-4 rounded border-[#e9e4df] text-[#b07d3b] focus:ring-[#b07d3b]/20 bg-[#fbf9f6] accent-[#b07d3b]" 
                />
                <span>Lembrar meu acesso</span>
              </label>
              <a 
                href="#" 
                onClick={(e) => { e.preventDefault(); alert("Funcionalidade de recuperação de senha em desenvolvimento."); }}
                className="text-xs font-extrabold text-[#b07d3b] hover:underline transition-all"
              >
                Esqueci minha senha
              </a>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 bg-[#0a192f] hover:bg-[#122540] text-[#dfba73] hover:text-[#f5e0a8] font-extrabold text-xs tracking-widest uppercase rounded-2xl transition-all shadow-lg shadow-[#0a192f]/20 mt-6 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-[#dfba73] border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  ACESSAR
                  <span className="text-sm font-bold">→</span>
                </>
              )}
            </button>
          </form>
          {/* Footer Access Secure Lock */}
          <div className="relative z-10 flex items-center justify-center gap-2 text-[#dfba73] text-[10px] font-bold mx-auto mt-8 opacity-80">
            <Lock size={12} className="text-[#dfba73]" />
            <span>Acesso seguro e protegido</span>
          </div>
        </div>
      </div>
    </div>
  );
}
