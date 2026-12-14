"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/** Símbolo de la hoja de íconos original (public/art/icons.svg). */
export function Icon({ name, size = 23 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <use href={`/art/icons.svg#${name}`} />
    </svg>
  );
}

type Look = "light" | "cta" | "white" | "more" | "on" | "danger light" | "";

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: Look;
  icon?: string;
  iconSize?: number;
}

export function Btn({ look = "light", icon, iconSize, className = "", children, type = "button", ...rest }: BtnProps) {
  return (
    <button type={type} className={`${look} ${className}`.trim() || undefined} {...rest}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
    </button>
  );
}

/** Enlace con aspecto de botón. */
export function LinkBtn({
  href,
  look = "light",
  icon,
  className = "",
  onClick,
  children,
}: {
  href: string;
  look?: Look;
  icon?: string;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`b ${look} ${className}`.trim()} onClick={onClick}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

interface RoundProps extends Omit<BtnProps, "look" | "children"> {
  icon: string;
  label: string;
}

export function RoundBtn({ icon, label, className = "light round", iconSize, ...rest }: RoundProps) {
  return (
    <button type="button" aria-label={label} title={label} className={className} {...rest}>
      <Icon name={icon} size={iconSize} />
    </button>
  );
}

export function Tile({
  label,
  src,
  onClick,
  className = "",
  eager,
  selected,
}: {
  label: string;
  src: string;
  onClick: () => void;
  className?: string;
  eager?: boolean;
  selected?: boolean;
}) {
  return (
    <button
      type="button"
      className={`tile ${className}${selected ? " chosen" : ""}`.trim()}
      onClick={onClick}
      aria-pressed={selected}
    >
      <img alt="" src={src} loading={eager ? undefined : "lazy"} decoding="async" />
      <span>{label}</span>
    </button>
  );
}

export function HeartBtn({
  on,
  onToggle,
  className = "heart",
}: {
  on: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <RoundBtn
      icon="heart"
      label={on ? "Quitar de favoritos" : "Agregar a favoritos"}
      aria-pressed={on}
      className={className + (on ? " fav" : "")}
      onClick={onToggle}
    />
  );
}

/** Cuadrícula para elegir por imagen: personajes, mundos, objetos y avatares. */
export function Picks({
  items,
  art,
  onPick,
  selected,
}: {
  items: readonly string[];
  art: "face" | "world" | "gift";
  onPick: (index: number) => void;
  selected?: number;
}) {
  return (
    <div className="grid pick">
      {items.map((label, i) => (
        <Tile
          key={label}
          label={label}
          src={`/art/${art}${i}.webp`}
          onClick={() => onPick(i)}
          selected={i === selected}
          eager
        />
      ))}
    </div>
  );
}

export function LogoMark() {
  return (
    <svg width="50" height="54" viewBox="0 0 50 50" aria-hidden="true">
      <path fill="#8044fa" d="M2 13Q13 12 24 20V45Q12 38 2 39M48 13Q37 12 26 20V45Q38 38 48 39" />
      <path
        fill="#ffc232"
        d="M24 0Q25 9 33 10Q25 11 24 18Q22 11 15 10Q22 9 24 0M38 0L40 4L44 6L40 7L38 11L36 7L32 6L36 4Z"
      />
    </svg>
  );
}

export function Planet() {
  return (
    <svg width="48" height="45" viewBox="0 0 50 46" aria-hidden="true">
      <circle cx="24" cy="24" r="16" fill="#8246ff" />
      <ellipse cx="24" cy="24" rx="24" ry="7" transform="rotate(-30 24 24)" stroke="#ffbb26" strokeWidth="4" fill="none" />
      <path
        fill="#ffbe20"
        d="M9 1L11 6L16 8L11 10L9 15L7 10L2 8L7 6ZM42 32l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z"
      />
    </svg>
  );
}
