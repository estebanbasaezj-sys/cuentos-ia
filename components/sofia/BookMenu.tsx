"use client";

import { useState } from "react";
import type { Book } from "@/lib/books";
import { SHARE_EXPIRATION_OPTIONS, TTS_SPEEDS, TTS_VOICES } from "@/lib/constants";
import type { TTSVoice } from "@/lib/openai";
import { useSofia } from "./SofiaProvider";
import { Btn, LinkBtn, RoundBtn } from "./ui";

type Panel = "menu" | "voice" | "share" | "report" | "delete";

const TITLES: Record<Panel, string> = {
  menu: "Opciones del cuento",
  voice: "Voz del narrador",
  share: "Compartir el cuento",
  report: "Reportar contenido",
  delete: "¿Eliminar este cuento?",
};

/** Lo que hace la persona adulta con un cuento propio: editar, descargar, compartir, reportar o eliminar. */
export default function BookMenu({
  book,
  missing,
  onBack,
  onPaint,
}: {
  book: Book;
  missing: number;
  onBack: () => void;
  onPaint: () => void;
}) {
  const { prefs, updatePrefs, close, toast, refreshStories, removeGuestEntries } = useSofia();
  const [panel, setPanel] = useState<Panel>("menu");
  const [busy, setBusy] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [reason, setReason] = useState("");
  const own = book.kind === "own";
  const narrated = own && !!book.audio?.length && book.audio.every(Boolean);

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    try {
      await action();
    } catch {
      toast(failure);
    }
    setBusy(false);
  };

  const request = async (path: string, init: RequestInit) => {
    const res = await fetch(`/api/stories/${book.id}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!res.ok) throw new Error();
    return res;
  };

  const download = () =>
    run(async () => {
      const res = await request("/pdf", { method: "POST" });
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${book.title}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "No se pudo crear el PDF. Intenta de nuevo.");

  const share = (expiresInDays: number) =>
    run(async () => {
      const res = await request("/share", { method: "POST", body: JSON.stringify({ expiresInDays }) });
      setShareUrl((await res.json()).shareUrl);
    }, "No se pudo crear el enlace. Intenta de nuevo.");

  const unshare = () =>
    run(async () => {
      await request("/share", { method: "DELETE" });
      setShareUrl("");
      toast("Listo: los enlaces de este cuento ya no funcionan.");
    }, "No se pudieron anular los enlaces.");

  const report = () =>
    run(async () => {
      await request("/report", { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
      toast("Reporte enviado. Gracias por avisarnos.");
      onBack();
    }, "No se pudo enviar el reporte. Intenta de nuevo.");

  const remove = () =>
    run(async () => {
      if (own) {
        await request("", { method: "DELETE" });
        await refreshStories();
      } else {
        removeGuestEntries([book.id]);
      }
      updatePrefs(({ favorites }) => ({ favorites: favorites.filter((f) => f !== book.id) }));
      close();
    }, "No se pudo eliminar. Intenta de nuevo.");

  return (
    <>
      <div className="row">
        <Btn onClick={panel === "menu" ? onBack : () => setPanel("menu")}>‹ Atrás</Btn>
        <RoundBtn icon="x" label="Cerrar" onClick={close} />
      </div>
      <h2>{TITLES[panel]}</h2>

      {panel === "menu" && (
        <div className="menu">
          {own && (
            <>
              <LinkBtn icon="pencil" href={`/cuento/${book.id}/editar`}>Editar textos y dibujos</LinkBtn>
              <Btn icon="file-down" onClick={download} disabled={busy}>{busy ? "Preparando…" : "Descargar PDF"}</Btn>
              <Btn icon="users-round" onClick={() => setPanel("share")}>Compartir con la familia</Btn>
            </>
          )}
          <Btn icon="audio-lines" onClick={() => setPanel("voice")}>Voz y velocidad</Btn>
          {missing > 0 && (
            <Btn icon="image" onClick={() => { onPaint(); onBack(); }}>
              {missing === 1 ? "Crear el dibujo que falta" : `Crear los ${missing} dibujos que faltan`}
            </Btn>
          )}
          {own && <Btn icon="shield-check" onClick={() => setPanel("report")}>Reportar contenido</Btn>}
          <Btn look="danger light" icon="trash-2" onClick={() => setPanel("delete")}>Eliminar cuento</Btn>
        </div>
      )}

      {panel === "voice" && (
        <>
          {own && !narrated && (
            <div className="menu">
              {TTS_VOICES.map((v) => (
                <Btn
                  key={v.value}
                  icon={prefs.voice === v.value ? "circle-check-big" : "audio-lines"}
                  aria-pressed={prefs.voice === v.value}
                  onClick={() => updatePrefs({ voice: v.value as TTSVoice })}
                >
                  <span>
                    {v.label}
                    <br />
                    <small className="hint">{v.description}</small>
                  </span>
                </Btn>
              ))}
            </div>
          )}
          <p className="hint">
            {own
              ? narrated
                ? "Este cuento ya está narrado. Para grabarlo con otra voz, edita el texto de sus páginas."
                : "La voz se genera con inteligencia artificial la primera vez que tocas «Escuchar»."
              : "Este cuento lo lee la voz de tu equipo."}
          </p>
          <div className="pills">
            {TTS_SPEEDS.map((s) => (
              <Btn key={s.value} aria-pressed={prefs.speed === s.value} onClick={() => updatePrefs({ speed: s.value })}>
                {prefs.speed === s.value ? "✓ " : ""}
                {s.label}
              </Btn>
            ))}
          </div>
        </>
      )}

      {panel === "share" &&
        (shareUrl ? (
          <>
            <input readOnly value={shareUrl} aria-label="Enlace del cuento" onFocus={(e) => e.target.select()} />
            <footer>
              <Btn
                look="cta"
                onClick={() =>
                  navigator.clipboard
                    .writeText(shareUrl)
                    .then(() => toast("Enlace copiado"))
                    .catch(() => toast("Mantén presionado el enlace para copiarlo."))
                }
              >
                Copiar enlace
              </Btn>
              <Btn onClick={unshare} disabled={busy}>Anular enlaces</Btn>
            </footer>
          </>
        ) : (
          <>
            <p className="hint">Cualquier persona con el enlace podrá leer y escuchar el cuento. ¿Por cuánto tiempo?</p>
            <div className="pills">
              {SHARE_EXPIRATION_OPTIONS.map((o) => (
                <Btn key={o.value} disabled={busy} onClick={() => share(o.value)}>{o.label}</Btn>
              ))}
            </div>
          </>
        ))}

      {panel === "report" && (
        <>
          <label>
            ¿Qué no es apropiado para niños?
            <textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <footer>
            <Btn look="cta" onClick={report} disabled={busy || reason.trim().length < 5}>Enviar reporte</Btn>
          </footer>
        </>
      )}

      {panel === "delete" && (
        <>
          <p>«{book.title}» se borrará para siempre.</p>
          <footer>
            <Btn onClick={() => setPanel("menu")}>No, conservarlo</Btn>
            <Btn look="danger light" icon="trash-2" onClick={remove} disabled={busy}>Sí, eliminar</Btn>
          </footer>
        </>
      )}
    </>
  );
}
