"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthPanel from "@/components/account/AuthPanel";
import { Btn, LinkBtn } from "@/components/sofia/ui";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: code, password }),
      });
      if (res.ok) setSuccess(true);
      else setError((await res.json()).error || "No se pudo cambiar la contraseña.");
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    }
    setLoading(false);
  };

  if (success) {
    return (
      <AuthPanel face={2} title="¡Listo!" text="Tu contraseña cambió. Ya puedes ingresar.">
        <LinkBtn look="cta" href="/login">Ingresar</LinkBtn>
      </AuthPanel>
    );
  }

  const type = showPassword ? "text" : "password";
  return (
    <AuthPanel face={2} title="Nueva contraseña" text="Escribe el código que llegó a tu correo." error={error}>
      <form onSubmit={handleSubmit}>
        <label>
          Correo electrónico
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Código de 6 dígitos
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            style={{ textAlign: "center", fontSize: 26, letterSpacing: ".3em" }}
            required
          />
        </label>
        <label>
          Nueva contraseña
          <input type={type} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" required minLength={6} />
        </label>
        <label>
          Repite la contraseña
          <input type={type} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
        </label>
        <label className="check">
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          <span>Mostrar la contraseña</span>
        </label>
        <Btn look="cta" type="submit" disabled={loading || code.length < 6}>{loading ? "Guardando…" : "Cambiar contraseña"}</Btn>
      </form>
      <p><Link href="/recuperar">Pedir otro código</Link></p>
    </AuthPanel>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
