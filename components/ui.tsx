import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
/** Prompt 01 reusable primitives — Modern Institutional Intelligence.
    Tokens live in app/globals.css (--mi-*); see DESIGN-SYSTEM.md. */
export function MiButton({ variant = "primary", className = "", ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "teal" | "ai" }) {
  return <button className={`mi-btn mi-btn-${variant} ${className}`} {...props} />;
}
export function MiCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`mi-card ${className}`}>{children}</section>;
}
export function MiInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="mi-input" {...props} />;
}
export function MiBadge({ children, tone = "" }: { children: ReactNode; tone?: "" | "teal" | "ai" }) {
  return <span className={`mi-badge ${tone ? `mi-badge-${tone}` : ""}`}>{children}</span>;
}
