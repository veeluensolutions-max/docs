// Root layout remains a server component (metadata exported here)
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Veeluen Docs - Sistema de Propostas e Orçamentos",
  description: "Gerencie propostas, orçamentos e relatórios técnicos com agilidade e segurança.",
};

import { ThemeProvider } from '@/components/theme/ThemeContext';
import { NotificationProvider } from '@/components/notifications/NotificationContext';
import '@/styles/theme.css';
import '@/styles/glass.css';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <NotificationProvider>
            {children}
          </NotificationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
