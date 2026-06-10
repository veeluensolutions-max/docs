"use client";

import { useEffect, useState } from "react";

interface ThemeToggleProps {
  className?: string;
}

const ThemeToggle = ({ className }: ThemeToggleProps) => {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  // Apply theme to the document root and persist
  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("theme") as "light" | "dark" | null;
      if (stored) {
        setTheme(stored);
      }
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = theme;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("theme", theme);
      }
    }
  }, [theme, mounted]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  if (!mounted) {
    return <div className={`p-2 rounded-full w-9 h-9 ${className || ""}`} />;
  }

  return (
    <button
      onClick={toggleTheme}
      className={`p-2 rounded-full bg-gray-200 hover:bg-gray-300 transition-colors ${className || ""}`}
      aria-label="Toggle light/dark mode"
    >
      {theme === "light" ? "🌞" : "🌙"}
    </button>
  );
};

export default ThemeToggle;
