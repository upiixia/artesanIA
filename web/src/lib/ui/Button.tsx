import type { ButtonHTMLAttributes, AnchorHTMLAttributes } from "react";

export type Variante = "principal" | "linea" | "ambar";
export type Tamano = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] font-semibold leading-tight text-center disabled:bg-line disabled:text-text-2 disabled:cursor-not-allowed";
const variantes: Record<Variante, string> = {
  principal: "bg-accent text-accent-ink",
  linea: "bg-transparent text-accent shadow-[inset_0_0_0_2px_var(--color-accent)]",
  ambar: "bg-amber text-amber-ink",
};
// Altura mínima de 48 px en sm y 52 px en md: el dedo y el proyector lo agradecen.
const tamanos: Record<Tamano, string> = {
  sm: "min-h-[48px] px-4 text-base",
  md: "min-h-[52px] px-6 text-lg",
};

type Props = { variante?: Variante; tamano?: Tamano };

export function Boton({ variante = "principal", tamano = "md", className = "", ...rest }: Props & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`${base} ${variantes[variante]} ${tamanos[tamano]} ${className}`} {...rest} />;
}

export function Enlace({ variante = "principal", tamano = "md", className = "", ...rest }: Props & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={`${base} no-underline ${variantes[variante]} ${tamanos[tamano]} ${className}`} {...rest} />;
}
