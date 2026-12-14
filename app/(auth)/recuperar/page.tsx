"use client";

import { useState } from "react";
import Link from "next/link";
import AuthPanel from "@/components/account/AuthPanel";
import { Btn, LinkBtn } from "@/components/sofia/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) setSent(true);
      else setError((await res.json()).error || "No se pudo enviar el código.");
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    }
    setLoading(false);
  };

  if (sent) {
    return (
      <AuthPanel
        face={4}
        title="Revisa tu correo"
        text={<>Si existe una cuenta con <b>{email}</b>, te enviamos un código de 6 dígitos. Mira también en spam. Vence en 15 minutos.</>}
      >
        <LinkBtn look="cta" href={`/restablecer?email=${encodeURIComponent(email)}`}>Ingresar código</LinkBtn>
        <footer>
          <Btn onClick={() => setSent(false)}>Enviar otro código</Btn>
        </footer>
        <p><Link href="/login">Volver a ingresar</Link></p>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel face={4} title="Recuperar contraseña" text="Te enviaremos un código para crear una nueva." error={error}>
      <form onSubmit={handleSubmit}>
        <label>
          Correo electrónico
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" required />
        </label>
        <Btn look="cta" type="submit" disabled={loading}>{loading ? "Enviando…" : "Enviar código"}</Btn>
      </form>
      <p><Link href="/login">Volver a ingresar</Link></p>
    </AuthPanel>
  );
}
