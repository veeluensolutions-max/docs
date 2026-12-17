"use client";
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiFetch, getClientId } from '@/lib/api';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, FileText, UserPlus, Link as LinkIcon, Calculator, Bell, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

export interface Notification {
  id: number;
  client_id: string;
  title: string;
  message: string;
  type: 'document_signed' | 'document_created' | 'new_contact' | 'whatsapp_status' | 'budget_created' | string;
  reference_id: string | null;
  is_read: number; // 0 or 1
  created_at: string;
}

export interface Toast {
  id: string;
  title: string;
  message: string;
  type: string;
  reference_id: string | null;
}

interface NotificationContextProps {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  socket: Socket | null;
  toasts: Toast[];
  removeToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(undefined);

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const unreadCount = notifications.filter(n => n.is_read === 0).length;

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const fetchNotifications = async () => {
    try {
      const data = await apiFetch<Notification[]>('/api/notifications');
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const clientId = getClientId();
    if (!clientId) {
      setLoading(false);
      return;
    }

    // Load initial notifications
    fetchNotifications();

    // Determine backend URL dynamically (supports full HTTPS URL in production via NEXT_PUBLIC_BACKEND_URL)
    const envBackendUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "");
    const host = process.env.NEXT_PUBLIC_BACKEND_HOST || window.location.hostname;
    const port = process.env.NEXT_PUBLIC_BACKEND_PORT || "3001";
    const activeHost = (host === "127.0.0.1" || host === "localhost") ? window.location.hostname : host;
    const socketUrl = envBackendUrl || `http://${activeHost}:${port}`;

    console.log(`Connecting to notification socket at: ${socketUrl} for client: ${clientId}`);

    const socketInstance = io(socketUrl, {
      query: { clientId },
      transports: ['websocket', 'polling']
    });

    socketInstance.on('connect', () => {
      console.log('Connected to notification WebSocket');
    });

    socketInstance.on('notification', (newNotif: Notification) => {
      console.log('Received real-time notification:', newNotif);
      setNotifications(prev => [newNotif, ...prev]);

      // Trigger toast!
      const toastId = Math.random().toString(36).substring(2, 9);
      setToasts(prev => [...prev, {
        id: toastId,
        title: newNotif.title,
        message: newNotif.message,
        type: newNotif.type,
        reference_id: newNotif.reference_id
      }]);

      // Auto remove after 6 seconds
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== toastId));
      }, 6000);

      // Efeito de tremer o sininho
      if (typeof window !== "undefined") {
        const bellIcon = document.getElementById("header-notification-bell");
        if (bellIcon) {
          bellIcon.classList.remove("animate-bell-ring");
          // Forçar reflow para reiniciar animação
          void bellIcon.offsetWidth;
          bellIcon.classList.add("animate-bell-ring");
        }
      }

      // Vibração sutil no celular
      try {
        if ('vibrate' in navigator) {
          navigator.vibrate(100);
        }
      } catch (e) {}
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  const markAsRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, {
        method: 'PATCH'
      });
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', {
        method: 'POST'
      });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const handleToastClick = (toast: Toast) => {
    removeToast(toast.id);
    if (!toast.reference_id) return;

    switch (toast.type) {
      case 'document_signed':
      case 'document_created':
        router.push(`/documents/${toast.reference_id}`);
        break;
      case 'budget_created':
        router.push(`/budget-calculator/solar/${toast.reference_id}`);
        break;
      case 'new_contact':
        if (toast.reference_id) {
          router.push(`/clients?contactId=${toast.reference_id}`);
        } else {
          router.push('/clients');
        }
        break;
      default:
        break;
    }
  };

  const getToastIcon = (type: string) => {
    switch (type) {
      case 'document_signed':
        return <CheckCircle size={18} className="text-emerald-500" />;
      case 'document_created':
        return <FileText size={18} className="text-blue-500" />;
      case 'new_contact':
        return <UserPlus size={18} className="text-violet-500" />;
      case 'whatsapp_status':
        return <LinkIcon size={18} className="text-teal-500" />;
      case 'budget_created':
        return <Calculator size={18} className="text-amber-500" />;
      default:
        return <Bell size={18} className="text-slate-500" />;
    }
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, loading, markAsRead, markAllAsRead, socket, toasts, removeToast }}>
      {children}
      
      {/* Toast Portal Container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 50, scale: 0.9, x: 50 }}
              animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
              exit={{ opacity: 0, y: -20, scale: 0.95, transition: { duration: 0.2 } }}
              layout
              onClick={() => handleToastClick(t)}
              className="pointer-events-auto w-full glass-card bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 flex gap-3 relative items-start hover:scale-[1.02] transition-transform duration-200 cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                {getToastIcon(t.type)}
              </div>
              <div className="flex-grow min-w-0 pr-4">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">{t.title}</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                  {t.message}
                </p>
              </div>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  removeToast(t.id);
                }}
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
