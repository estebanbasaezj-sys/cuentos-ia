"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthPanel from "@/components/account/AuthPanel";
import { Btn } from "@/components/sofia/ui";

/** Solo direcciones de esta misma app: evita que un enlace lleve a otro sitio después de ingresar. */
function safePath(value: string | null): string {
  if (!value) return "/biblioteca";
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : "/biblioteca";
  } catch {
    return "/biblioteca";
  }
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await signIn("credentials", { email, password, redirect: false }).catch(() => undefined);
    setLoading(false);

    if (!res) setError("Sin conexión. Intenta de nuevo.");
    else if (res.error) setError("El correo o la contraseña no coinciden.");
    else router.push(safePath(params.get("callbackUrl")));
  };

  return (
    <AuthPanel face={0} title="¡Hola de nuevo!" text="Ingresa para ver los cuentos de tu familia." error={error}>
      <form onSubmit={handleSubmit}>
        <label>
          Correo electrónico
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" required />
        </label>
        <label>
          Contraseña
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <Btn look="cta" type="submit" disabled={loading}>{loading ? "Ingresando…" : "Ingresar"}</Btn>
      </form>
      <p><Link href="/recuperar">Olvidé mi contraseña</Link></p>
      <p>¿Primera vez aquí? <Link href="/register">Crea una cuenta gratis</Link></p>
    </AuthPanel>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
