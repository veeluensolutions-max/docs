"use client";
import { 
  Bell, 
  Search, 
  Sun, 
  Moon, 
  CheckCircle, 
  FileText, 
  UserPlus, 
  Link, 
  Unlink, 
  Calculator, 
  Check, 
  Inbox,
  Menu
} from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeContext';
import { useState, useEffect } from 'react';
import { useNotifications } from '@/components/notifications/NotificationContext';
import { useCompany } from '@/components/company/CompanyContext';
import { useRouter } from 'next/navigation';

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu?: () => void }) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications();
  const { companies, activeCompany, setActiveCompanyBySlug } = useCompany();
  const [isOpen, setIsOpen] = useState(false);
  
  const [email, setEmail] = useState("visitante@veeluen.ai");
  const [role, setRole] = useState("Vendas");

  const handleNotificationClick = async (notif: any) => {
    if (notif.is_read === 0) {
      await markAsRead(notif.id);
    }
    setIsOpen(false);
    
    if (!notif.reference_id) return;
    
    switch (notif.type) {
      case 'document_signed':
      case 'document_created':
      case 'document_viewed':
        router.push(`/documents/${notif.reference_id}`);
        break;
      case 'budget_created':
        router.push(`/budget-calculator/solar/${notif.reference_id}`);
        break;
      case 'new_contact':
        if (notif.reference_id) {
          router.push(`/clients?contactId=${notif.reference_id}`);
        } else {
          router.push('/clients');
        }
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedEmail = localStorage.getItem("x-client-id");
      const storedRole = localStorage.getItem("user-role");
      if (storedEmail) setEmail(storedEmail);
      if (storedRole) setRole(storedRole === "admin" ? "Diretoria" : "Vendas");
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.notification-container')) {
        setIsOpen(false);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [isOpen]);

  const nameParts = email.split('@')[0];
  const displayName = nameParts.charAt(0).toUpperCase() + nameParts.slice(1);
  const initials = nameParts.slice(0, 2).toUpperCase();

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Agora mesmo';
    if (diffMins < 60) return `Há ${diffMins} min`;
    if (diffHours < 24) return `Há ${diffHours} h`;
    if (diffDays === 1) return 'Ontem';
    return `Há ${diffDays} dias`;
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'document_signed':
        return <CheckCircle size={16} className="text-emerald-500 dark:text-emerald-400" />;
      case 'document_created':
        return <FileText size={16} className="text-blue-500 dark:text-blue-400" />;
      case 'new_contact':
        return <UserPlus size={16} className="text-violet-500 dark:text-violet-400" />;
      case 'whatsapp_status':
        return <Link size={16} className="text-teal-500 dark:text-teal-400" />;
      case 'budget_created':
        return <Calculator size={16} className="text-amber-500 dark:text-amber-400" />;
      default:
        return <Bell size={16} className="text-slate-500 dark:text-slate-400" />;
    }
  };

  return (
    <header className="h-20 glass-card border-b border-slate-200 flex items-center justify-between gap-2 md:gap-4 px-4 md:px-8 shrink-0">
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menu"
            className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-[#0a192f] hover:bg-slate-100 cursor-pointer"
          >
            <Menu size={22} />
          </button>
        )}
        <div className="hidden md:flex items-center gap-3 text-slate-400 w-64 lg:w-72 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100 focus-within:border-[#b07d3b]/30 focus-within:ring-2 focus-within:ring-[#b07d3b]/10 transition-all">
          <Search size={18} />
          <input 
            type="text" 
            placeholder="Buscar clientes, propostas ou relatórios..." 
            className="w-full bg-transparent border-none focus:outline-none text-sm font-medium text-slate-700 placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Seletor Global de Empresa no Topo */}
      <div className="flex items-center bg-slate-100/90 p-1 rounded-full border border-slate-200/80 shadow-inner overflow-x-auto max-w-full">
        {companies.map((comp) => {
          const isActive = activeCompany.slug === comp.slug;
          const isExcelencia = comp.slug === "excelencia-ambiental";
          return (
            <button
              key={comp.slug}
              type="button"
              onClick={() => setActiveCompanyBySlug(comp.slug)}
              className={`px-3 md:px-4 py-1.5 rounded-full text-[11px] md:text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? isExcelencia
                    ? "bg-[#0f3d2e] text-emerald-300 shadow-sm"
                    : "bg-[#0a192f] text-[#d4a373] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {comp.name}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-6">
        <div className="relative notification-container">
          <button 
            onClick={() => setIsOpen(!isOpen)}
            className="text-slate-400 hover:text-[#0a192f] dark:hover:text-white transition-colors relative p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-850"
            aria-label="Notificações"
          >
            <Bell id="header-notification-bell" size={22} className="transition-transform" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full border border-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {isOpen && (
            <div className="absolute right-0 mt-3 w-96 glass-card bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-4 transition-all duration-200 max-h-[450px] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">Notificações</span>
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllAsRead}
                    className="text-xs font-semibold text-[#b07d3b] hover:text-[#0a192f] dark:hover:text-white flex items-center gap-1 transition-colors"
                  >
                    <Check size={14} />
                    Marcar todas como lidas
                  </button>
                )}
              </div>

              <div className="overflow-y-auto py-2 flex-grow space-y-1 custom-scrollbar">
                {loading ? (
                  <div className="text-center py-8 text-xs text-slate-400">Carregando...</div>
                ) : notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-400 dark:text-slate-500 gap-2">
                    <Inbox size={32} strokeWidth={1.5} />
                    <span className="text-xs font-medium">Nenhuma notificação por enquanto</span>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div 
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`flex items-start gap-3 p-3 rounded-xl transition-all cursor-pointer border ${
                        notif.is_read === 0 
                          ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100/50 dark:border-slate-800 font-semibold text-slate-900 dark:text-slate-100' 
                          : 'bg-transparent border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-50/40 dark:hover:bg-slate-850/40'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                        {getNotificationIcon(notif.type)}
                      </div>
                      <div className="flex-grow space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-800 dark:text-slate-200 truncate">{notif.title}</span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium shrink-0">
                            {formatRelativeTime(notif.created_at)}
                          </span>
                        </div>
                        <p className="text-xs leading-normal font-normal text-slate-500 dark:text-slate-400 break-words line-clamp-2">
                          {notif.message}
                        </p>
                      </div>
                      {notif.is_read === 0 && (
                        <div className="w-2 h-2 rounded-full bg-[#b07d3b] shrink-0 mt-1.5 self-start"></div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        <button onClick={toggleTheme} className="text-slate-400 hover:text-[#0a192f] dark:hover:text-white transition-colors p-2 rounded" aria-label="Toggle theme">
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <div className="flex items-center gap-3 pl-6 border-l border-slate-200 dark:border-slate-800">
          <div className="text-right hidden md:block">
            <p className="text-sm font-bold text-[#0a192f] dark:text-slate-100">{displayName}</p>
            <p className="text-xs font-medium text-slate-500">{role}</p>
          </div>
          <div className="h-10 w-10 rounded-full bg-[#0a192f] flex items-center justify-center text-[#d4a373] font-black text-sm shadow-md">
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
