"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { apiFetch } from "@/lib/api";

export interface CompanyInfo {
  id: number;
  slug: "veeluen-solutions" | "excelencia-ambiental" | string;
  name: string;
  cnpj?: string;
  default_tax_rate: number;
  default_variable_rate: number;
  primary_color: string;
  accent_color: string;
}

const DEFAULT_COMPANIES: CompanyInfo[] = [
  {
    id: 1,
    slug: "veeluen-solutions",
    name: "Veeluen Solutions",
    default_tax_rate: 0.28,
    default_variable_rate: 0,
    primary_color: "#0a192f",
    accent_color: "#d4a373",
  },
  {
    id: 2,
    slug: "excelencia-ambiental",
    name: "Excelência Ambiental",
    default_tax_rate: 0.28,
    default_variable_rate: 0,
    primary_color: "#0f3d2e",
    accent_color: "#10b981",
  },
];

interface CompanyContextProps {
  companies: CompanyInfo[];
  activeCompany: CompanyInfo;
  setActiveCompanyBySlug: (slug: string) => void;
  refreshCompanies: () => Promise<void>;
}

const CompanyContext = createContext<CompanyContextProps | undefined>(undefined);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [companies, setCompanies] = useState<CompanyInfo[]>(DEFAULT_COMPANIES);
  const [activeSlug, setActiveSlug] = useState<string>("veeluen-solutions");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("active-company-slug");
      if (saved) setActiveSlug(saved);
    }
  }, []);

  const refreshCompanies = useCallback(async () => {
    try {
      const data = await apiFetch<CompanyInfo[]>("/v1/noise-heat/companies");
      if (Array.isArray(data) && data.length > 0) {
        setCompanies(data);
      }
    } catch {
      // mantém fallback padrão
    }
  }, []);

  useEffect(() => {
    refreshCompanies();
  }, [refreshCompanies]);

  const setActiveCompanyBySlug = (slug: string) => {
    setActiveSlug(slug);
    if (typeof window !== "undefined") {
      localStorage.setItem("active-company-slug", slug);
    }
  };

  const activeCompany =
    companies.find((c) => c.slug === activeSlug) || companies[0] || DEFAULT_COMPANIES[0];

  return (
    <CompanyContext.Provider
      value={{
        companies,
        activeCompany,
        setActiveCompanyBySlug,
        refreshCompanies,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error("useCompany deve ser usado dentro de CompanyProvider");
  }
  return ctx;
}
