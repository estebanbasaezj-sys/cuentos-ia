import type { ReactNode } from "react";

/** Tarjeta con personaje para ingresar, registrarse y recuperar la clave. */
export default function AuthPanel({
  face,
  title,
  text,
  error,
  children,
}: {
  face: number;
  title: string;
  text: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="panel">
      <img alt="" src={`/art/face${face}.webp`} />
      <h1>{title}</h1>
      <p className="hint">{text}</p>
      {error && (
        <div className="note error" role="alert">
          <p>{error}</p>
        </div>
      )}
      {children}
    </div>
  );
}
