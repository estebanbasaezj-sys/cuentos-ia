"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { HEROES } from "@/lib/catalog";
import { useSofia } from "./SofiaProvider";
import DialogHead from "./DialogHead";
import { Picks } from "./ui";

export default function ProfilePicker() {
  const { prefs, updatePrefs, close, userId, userName, usage, isPremium, setView } = useSofia();
  const router = useRouter();

  return (
    <>
      <DialogHead title="Elige tu avatar" />
      <Picks
        items={HEROES}
        art="face"
        selected={prefs.avatar}
        onPick={(avatar) => {
          updatePrefs({ avatar });
          close();
        }}
      />
      <h3 style={{ marginTop: 24 }}>Para familias</h3>
      {userId ? (
        <>
          <p>
            {userName ? `Hola, ${userName}. ` : ""}
            {!usage
              ? "Tus cuentos se guardan en tu cuenta."
              : isPremium
                ? "Tienes el plan Premium."
                : usage.freeRemaining > 0
                  ? "Tienes un cuento gratis para crear esta semana."
                  : "Ya creaste tu cuento gratis de esta semana."}
          </p>
          <Link href="/perfil">Mi cuenta</Link> · <Link href="/precios">Planes</Link> ·{" "}
          <a
            href="#salir"
            onClick={async (e) => {
              e.preventDefault();
              setView(null);
              await signOut({ redirect: false });
              router.push("/");
            }}
          >
            Cerrar sesión
          </a>
        </>
      ) : (
        <>
          <p>Los cuentos se guardan en este navegador. Con una cuenta gratis te acompañan en todos tus equipos.</p>
          <Link href="/login">Ingresar</Link> · <Link href="/register">Crear cuenta</Link>
        </>
      )}
    </>
  );
}
