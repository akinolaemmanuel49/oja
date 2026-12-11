import type { ThemeConfig } from "./types";

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: ThemeConfig;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "minimal-studio",
    name: "Minimal Studio",
    description: "Crisp neutral gallery with cobalt accents",
    theme: {
      colors: {
        primary: "#2563eb",
        secondary: "#1e293b",
        accent: "#eef4ff",
        background: "#ffffff",
        text: "#111827",
        textSecondary: "#6b7280",
      },
      fonts: {
        heading: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
      },
      borderRadius: "medium",
    },
  },
  {
    id: "editorial-noir",
    name: "Editorial Noir",
    description: "High-contrast luxury lookbook typography",
    theme: {
      colors: {
        primary: "#111827",
        secondary: "#374151",
        accent: "#f3f4f6",
        background: "#fcfcfd",
        text: "#09090b",
        textSecondary: "#52525b",
      },
      fonts: {
        heading: "Georgia, Cambria, serif",
        body: "Inter, system-ui, sans-serif",
      },
      borderRadius: "none",
    },
  },
  {
    id: "warm-terracotta",
    name: "Warm Terracotta",
    description: "Artisanal earth tones on warm ivory",
    theme: {
      colors: {
        primary: "#c2410c",
        secondary: "#431407",
        accent: "#ffedd5",
        background: "#fffaf5",
        text: "#292524",
        textSecondary: "#78716c",
      },
      fonts: {
        heading: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
      },
      borderRadius: "large",
    },
  },
  {
    id: "nordic-crisp",
    name: "Nordic Crisp",
    description: "Cool slate surfaces with indigo highlights",
    theme: {
      colors: {
        primary: "#4f46e5",
        secondary: "#0f172a",
        accent: "#e0e7ff",
        background: "#f8fafc",
        text: "#0f172a",
        textSecondary: "#475569",
      },
      fonts: {
        heading: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
      },
      borderRadius: "small",
    },
  },
  {
    id: "emerald-market",
    name: "Emerald Market",
    description: "Fresh botanical commerce palette",
    theme: {
      colors: {
        primary: "#047857",
        secondary: "#064e3b",
        accent: "#d1fae5",
        background: "#ffffff",
        text: "#064e3b",
        textSecondary: "#4b5563",
      },
      fonts: {
        heading: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
      },
      borderRadius: "medium",
    },
  },
];
