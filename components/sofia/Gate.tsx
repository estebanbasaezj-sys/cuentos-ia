"use client";

import { useState } from "react";
import type { GateResult, Story } from "@/types";
import { useSofia } from "./SofiaProvider";
import DialogHead from "./DialogHead";
import { Btn, LinkBtn } from "./ui";

const REASONS: Record<string, { title: string; text: string }> = {
  guest_limit: {
    title: "¡Qué buena imaginación!",
    text: "Para seguir creando, una persona adulta puede abrir una cuenta gratis. Tus cuentos quedarán guardados y los próximos tendrán ilustraciones hechas solo para ti.",
  },
  guest_saved: {
    title: "¡Fin! ¿Creamos otro?",
    text: "Este cuento quedó guardado en «Mis cuentos», en este navegador. Con una cuenta gratis podrás llevarlo a todos tus equipos y crear cuentos con ilustraciones hechas solo para ti.",
  },
  weekly_limit: {
    title: "Ya creaste tu cuento de esta semana",
    text: "El plan gratuito incluye un cuento ilustrado por semana. Mientras tanto, puedes volver a leer los que ya tienes.",
  },
  premium_length: { title: "Cuentos más largos", text: "Los cuentos de 6 y 8 páginas son parte del plan Premium." },
  premium_style: { title: "Estilo Premium", text: "Este estilo de ilustración es parte del plan Premium." },
  insufficient_credits: { title: "Faltan créditos", text: "Tus créditos no alcanzan para esto. Prueba con un cuento más corto o suma un pack." },
  premium_feature: { title: "Función Premium", text: "Esta función es parte del plan Premium." },
  library_limit: {
    title: "Tu biblioteca está llena",
    text: "El plan gratuito guarda hasta 10 cuentos. Elimina alguno para crear uno nuevo.",
  },
  daily_narrations: { title: "Narraciones de hoy", text: "Ya usaste las narraciones de hoy. Mañana tendrás más." },
  daily_images: { title: "Ilustraciones de hoy", text: "Ya usaste las ilustraciones de hoy. Mañana tendrás más." },
  daily_limit: { title: "Por hoy, es suficiente", text: "Ya creaste 3 cuentos hoy. Mañana puedes crear más." },
  avatar_account: {
    title: "Tu propio protagonista",
    text: "Para convertir una foto en un personaje de cuento, una persona adulta puede abrir una cuenta gratis. El personaje queda guardado para todos tus cuentos.",
  },
  daily_avatars: { title: "Personajes de hoy", text: "Ya creaste 3 personajes hoy. Mañana puedes crear más." },
  avatar_full: {
    title: "Ya tienes 6 personajes",
    text: "Borra alguno en «¿Quién protagoniza tu cuento?» para crear uno nuevo.",
  },
  monthly_limit: { title: "Límite del mes", text: "Ya creaste 15 cuentos este mes. El contador se reinicia el próximo." },
};

/** Explica por qué no se puede seguir y qué hacer. Reemplaza los avisos de pago en pantalla completa. */
export function Gate({ gate }: { gate: GateResult }) {
  const { close, start } = useSofia();
  const { title, text } = REASONS[gate.reason || ""] || REASONS.premium_feature;

  return (
    <>
      <DialogHead title={title} />
      <p style={{ lineHeight: 1.45, maxWidth: 600, margin: "0 auto" }}>{text}</p>
      <footer>
        {gate.paywallType === "account" ? (
          <>
            <LinkBtn look="cta" href="/register">Crear cuenta gratis</LinkBtn>
            {gate.reason === "guest_saved" ? (
              <Btn onClick={() => start()}>Crear otro cuento</Btn>
            ) : (
              <LinkBtn href="/login?callbackUrl=/crear">Ya tengo cuenta</LinkBtn>
            )}
          </>
        ) : gate.paywallType === "info" ? (
          <Btn look="cta" onClick={close}>Entendido</Btn>
        ) : (
          <>
            <LinkBtn look="cta" href={gate.paywallType === "topup" ? "/precios#topup" : "/precios"}>Ver planes</LinkBtn>
            <Btn onClick={close}>Ahora no</Btn>
          </>
        )}
      </footer>
    </>
  );
}

export function FailedStory({ story }: { story: Story }) {
  const { close, start, refreshStories, toast } = useSofia();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    const res = await fetch(`/api/stories/${story.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return toast("No se pudo eliminar. Intenta de nuevo.");
    await refreshStories();
    close();
  };

  return (
    <>
      <DialogHead title="Este cuento no se terminó" />
      <p>{story.error_message || "Algo falló mientras lo creábamos."} No descontó nada de tu plan.</p>
      <footer>
        <Btn look="cta" icon="wand-sparkles" onClick={() => start()}>Crear otro</Btn>
        <Btn icon="trash-2" onClick={remove} disabled={busy}>Eliminar</Btn>
      </footer>
    </>
  );
}
