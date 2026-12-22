"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Users, FileText, Settings, LogOut, Calculator, MessageSquare, Megaphone, Bot, Wallet } from 'lucide-react';
import Image from 'next/image';

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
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

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0">
      <div className="h-20 flex items-center px-6 border-b border-slate-100">
        <Image src="/logo.png" alt="Veeluen Solutions" width={140} height={45} className="object-contain" />
      </div>
      <nav className="flex-1 px-4 py-6 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl font-bold transition-all ${
                isActive 
                  ? 'bg-[#0a192f] text-[#d4a373] shadow-md shadow-[#0a192f]/10' 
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
}
