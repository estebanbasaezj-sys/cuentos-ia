"use client";

import { useSofia } from "./SofiaProvider";
import { Btn, RoundBtn } from "./ui";

/** Encabezado común de los pasos: atrás, cerrar y título. */
export default function DialogHead({ title, onBack }: { title: string; onBack?: () => void }) {
  const { close } = useSofia();
  return (
    <>
      <div className="row">
        {onBack ? <Btn onClick={onBack}>‹ Atrás</Btn> : <span />}
        <RoundBtn icon="x" label="Cerrar" onClick={close} />
      </div>
      <h2>{title}</h2>
    </>
  );
}
