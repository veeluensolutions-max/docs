"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Users, FileText, Settings, LogOut, Calculator, MessageSquare, Megaphone, Bot, Wallet, Package, X } from 'lucide-react';
import Image from 'next/image';
import { useCompany } from '@/components/company/CompanyContext';

export function Sidebar({ mobileOpen = false, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeCompany } = useCompany();
  const isExcelencia = activeCompany.slug === 'excelencia-ambiental';
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const userRole = typeof window !== 'undefined' ? localStorage.getItem('user-role') : null;
    setIsAdmin(userRole === 'admin');
  }, []);

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Clientes', href: '/clients', icon: Users },
    { name: 'Documentos', href: '/documents', icon: FileText },
    { name: 'Calculadora', href: '/budget-calculator', icon: Calculator },
    { name: 'Catálogo', href: '/catalog', icon: Package },
    { name: 'Financeiro', href: '/payments', icon: Wallet },
    { name: 'WhatsApp', href: '/whatsapp', icon: MessageSquare },
    { name: 'Disparos', href: '/broadcast', icon: Megaphone },
    { name: 'Agente IA', href: '/agent', icon: Bot },
  ];

  if (isAdmin) {
    navItems.push({ name: 'Funcionários', href: '/admin', icon: Settings });
  }

  const handleLogout = (e: React.MouseEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      localStorage.removeItem("x-client-id");
      localStorage.removeItem("user-role");
    }
    router.push("/login");
  };

  const sidebarContent = (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0">
      <div className="h-20 flex items-center justify-between px-6 border-b border-slate-100">
        {isExcelencia ? (
          <div className="flex flex-col">
            <span className="text-sm font-black tracking-tight text-[#0f3d2e] leading-tight">
              EXCELÊNCIA AMBIENTAL
            </span>
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-emerald-600">
              Engenharia &amp; SST
            </span>
          </div>
        ) : (
          <Image src="/logo.png" alt="Veeluen Solutions" width={140} height={45} className="object-contain" />
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={20} />
          </button>
        )}
      </div>
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => onClose?.()}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl font-bold transition-all ${
                isActive 
                  ? isExcelencia
                    ? 'bg-[#0f3d2e] text-emerald-300 shadow-md shadow-[#0f3d2e]/15'
                    : 'bg-[#0a192f] text-[#d4a373] shadow-md shadow-[#0a192f]/10'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-[#0a192f]'
              }`}
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              {item.name}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-100">
        <a 
          href="#" 
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-3 rounded-xl font-bold text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all cursor-pointer"
        >
          <LogOut size={20} />
          Sair do Sistema
        </a>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex h-full shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0a192f]/60 backdrop-blur-xs"
            onClick={() => onClose?.()}
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
