"use client";

import { Btn } from "@/components/sofia/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="sky">
      <div className="panel" role="alert">
        <img alt="" src="/art/face4.webp" />
        <h1>Algo se enredó</h1>
        <p className="hint">Tus cuentos están a salvo. Intenta de nuevo.</p>
        <Btn look="cta" onClick={reset}>Intentar de nuevo</Btn>
      </div>
    </div>
  );
}
