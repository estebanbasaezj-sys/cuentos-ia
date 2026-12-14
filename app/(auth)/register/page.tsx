"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthPanel from "@/components/account/AuthPanel";
import { Btn } from "@/components/sofia/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdult, setIsAdult] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, isAdult }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo crear la cuenta.");
        return;
      }
      const login = await signIn("credentials", { email, password, redirect: false });
      if (login?.error) setError("La cuenta está creada, pero no pudimos ingresar. Prueba desde «Ingresar».");
      else router.push("/crear");
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPanel face={5} title="Crea tu cuenta" text="Para una persona adulta de la familia. Es gratis." error={error}>
      <form onSubmit={handleSubmit}>
        <label>
          Tu nombre
          <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: María" required minLength={2} maxLength={50} />
        </label>
        <label>
          Correo electrónico
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" required />
        </label>
        <label>
          Contraseña
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" required minLength={6} />
        </label>
        <label className="check">
          <input type="checkbox" checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} required />
          <span>Confirmo que soy mayor de 18 años y acepto los términos de uso del servicio.</span>
        </label>
        <Btn look="cta" type="submit" disabled={loading || !isAdult}>{loading ? "Creando cuenta…" : "Crear cuenta gratis"}</Btn>
      </form>
      <p>¿Ya tienes cuenta? <Link href="/login">Ingresa aquí</Link></p>
    </AuthPanel>
  );
}
