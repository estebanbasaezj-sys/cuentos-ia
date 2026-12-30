"use client";

import { useEffect, useState } from "react";
import type { Avatar, GateResult } from "@/types";
import { useSofia } from "./SofiaProvider";
import DialogHead from "./DialogHead";
import { Btn } from "./ui";

/** Lado más largo de la foto que se envía: basta para la cara y pesa unos 300 KB. */
const MAX_SIDE = 1024;

/** Reduce la foto en el equipo. Al redibujarla se pierden los datos ocultos, como el lugar donde se tomó. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

type Stage = { type: "form" } | { type: "drawing" } | { type: "done"; avatar: Avatar };

/** Convierte una foto del niño o la niña en un protagonista dibujado. */
export default function AvatarMaker({ onBack, onDone }: { onBack: () => void; onDone: (avatar: Avatar) => void }) {
  const { setView, dialogRef } = useSofia();
  const [photo, setPhoto] = useState<string>();
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState<Stage>({ type: "form" });
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [stage, dialogRef]);

  const choose = async (file: File | undefined) => {
    setError(undefined);
    if (!file) return;
    try {
      setPhoto(await shrink(file));
    } catch {
      setError("No pudimos abrir esa foto. Prueba con otra en formato JPG o PNG.");
    }
  };

  const draw = async () => {
    if (!photo) return;
    setError(undefined);
    setStage({ type: "drawing" });
    try {
      const res = await fetch("/api/avatars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), photo, consent }),
        signal: AbortSignal.timeout(170_000),
      });
      const data = await res.json().catch(() => ({}));
      if (data.gate) return setView({ type: "gate", gate: data.gate as GateResult });
      if (!res.ok) throw new Error(data.error);
      setPhoto(undefined); // la foto ya no hace falta en ninguna parte
      setStage({ type: "done", avatar: data.avatar });
    } catch (err) {
      const message = err instanceof TypeError || (err as Error).name === "TimeoutError" ? undefined : (err as Error).message;
      setError(message || "No pudimos conectar. Revisa tu internet e intenta de nuevo.");
      setStage({ type: "form" });
    }
  };

  if (stage.type === "done") {
    const { avatar } = stage;
    return (
      <>
        <DialogHead title={`¡Así quedó ${avatar.name}!`} onBack={onBack} />
        <img className="avatar-result" alt={`${avatar.name}, dibujado como personaje de cuento`} src={avatar.image_url} />
        <p className="hint">Queda guardado en tus personajes para todos tus cuentos.</p>
        <footer>
          <Btn onClick={() => setStage({ type: "form" })}>Probar con otra foto</Btn>
          <Btn look="cta" icon="wand-sparkles" onClick={() => onDone(avatar)}>
            Usar en mi cuento
          </Btn>
        </footer>
      </>
    );
  }

  if (stage.type === "drawing") {
    return (
      <div className="making">
        <DialogHead title={`Dibujando a ${name.trim()}…`} />
        <div className="avatar-drawing">{photo && <img alt="" src={photo} />}</div>
        <p role="status">Sofia está mezclando los colores. Tarda menos de un minuto.</p>
      </div>
    );
  }

  const ready = !!photo && !!name.trim() && consent;
  return (
    <form
      className="avatar-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void draw();
      }}
    >
      <DialogHead title="Tu protagonista, con una foto" onBack={onBack} />
      <p className="hint">
        Elige una foto donde se vea bien su cara, de frente y con luz. Sofia la convierte en un personaje de cuento.
        La foto no se guarda: solo el dibujo.
      </p>
      <label className="photo-pick">
        {photo ? <img alt="Foto elegida" src={photo} /> : <span>Elegir foto</span>}
        <input type="file" accept="image/*" onChange={(e) => void choose(e.target.files?.[0])} />
      </label>
      {photo && <p className="hint">Toca la foto para cambiarla.</p>}
      <label>
        ¿Cómo se llama?
        <input
          maxLength={20}
          placeholder="Ej.: Sofía"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      <label className="consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        Soy su mamá, papá o la persona adulta a cargo, y autorizo usar esta foto para crear su personaje.
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <footer>
        <Btn look="cta" icon="wand-sparkles" type="submit" disabled={!ready}>
          Crear personaje
        </Btn>
      </footer>
    </form>
  );
}
