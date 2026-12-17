// src/lib/api.ts

export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL
  ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/$/, "")
  : typeof window !== "undefined"
  ? `http://${process.env.NEXT_PUBLIC_BACKEND_HOST || "localhost"}:${process.env.NEXT_PUBLIC_BACKEND_PORT || "3001"}`
  : `http://${process.env.NEXT_PUBLIC_BACKEND_HOST || "127.0.0.1"}:${process.env.NEXT_PUBLIC_BACKEND_PORT || "3001"}`;

export function getClientId(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("x-client-id");
  }
  return null;
}

export function setClientId(clientId: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("x-client-id", clientId);
  }
}

export function clearClientId(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("x-client-id");
  }
}

export function getUserRole(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("user-role");
  }
  return null;
}

export function setUserRole(role: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("user-role", role);
  }
}

export function clearUserRole(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("user-role");
  }
}

export interface ApiFetchOptions extends RequestInit {
  bodyData?: any;
}

export async function apiFetch<T = any>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const url = `${BACKEND_URL}${path.startsWith("/") ? path : `/${path}`}`;
  
  const headers = new Headers(options.headers || {});
  
  const clientId = getClientId();
  if (clientId) {
    headers.set("x-client-id", clientId);
  }
  
  if (options.bodyData) {
    headers.set("Content-Type", "application/json");
    options.body = JSON.stringify(options.bodyData);
  }
  
  const config: RequestInit = {
    ...options,
    headers,
  };
  
  const response = await fetch(url, config);
  
  if (!response.ok) {
    let errorMsg = "Erro na requisição da API";
    try {
      const errorJson = await response.json();
      if (errorJson && errorJson.error) {
        errorMsg = errorJson.error;
      }
    } catch (e) {
      // ignore parsing error
    }
    throw new Error(errorMsg);
  }
  
  // Some endpoints might return empty/no-content response, so check if there is content to parse
  const text = await response.text();
  return text ? JSON.parse(text) : ({} as T);
}
