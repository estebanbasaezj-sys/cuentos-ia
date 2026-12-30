"use client";

import { useEffect, useState } from "react";
import { HEROES, WORLDS } from "@/lib/catalog";
import { useSofia, type Job } from "./SofiaProvider";
import { Btn, RoundBtn } from "./ui";

function messages(job: Job): string[] {
  const hero = job.draft?.nickname || job.draft?.avatar?.name || HEROES[job.heroId];
  const world = WORLDS[job.worldId];
  if (job.stage === "generating_images") {
    return ["Mezclando los colores…", `Dibujando a ${hero}…`, "Poniendo brillos en cada página…", "Dando las últimas pinceladas…"];
  }
  return [
    `${hero} prepara la mochila…`,
    `Viajando a ${world}…`,
    "Buscando las palabras más divertidas…",
    "Escribiendo el final…",
    "Apenas esté escrito, el libro se abre y los dibujos van apareciendo",
  ];
}

/** Espera mientras la IA escribe y dibuja. Se puede cerrar y seguir explorando. */
export default function Making() {
  const { job, close, create, start } = useSofia();
  const [turn, setTurn] = useState(0);
  const [eased, setEased] = useState(0);

  const drawing = job?.stage === "generating_images";
  useEffect(() => {
    setTurn(0);
    const timer = setInterval(() => setTurn((t) => t + 1), 3200);
    return () => clearInterval(timer);
  }, [drawing]);

  // El avance real llega a saltos: entre uno y otro la barra sigue moviéndose
  const real = job?.progress ?? 0;
  useEffect(() => {
    setEased((e) => Math.max(e, real));
    const limit = real < 35 ? 34 : 97;
    const timer = setInterval(() => setEased((e) => e + Math.max(0, limit - e) * 0.045), 900);
    return () => clearInterval(timer);
  }, [real]);

  if (!job) return null;

  if (job.status === "failed") {
    return (
      <>
        <div className="row">
          <span />
          <RoundBtn icon="x" label="Cerrar" onClick={close} />
        </div>
        <h2>¡Uy! La magia se enredó</h2>
        <p role="alert">{job.error || "No pudimos terminar el cuento."}</p>
        <footer>
          <Btn look="cta" icon="refresh-cw" onClick={() => (job.draft ? create(job.draft) : start())}>
            Intentar de nuevo
          </Btn>
        </footer>
      </>
    );
  }

  const guest = job.kind === "guest";
  const shown = guest ? Math.min(96, eased * 2.8) : eased;
  const list = messages(job);

  return (
    <div className="making">
      <div className="row">
        <span />
        <RoundBtn icon="x" label="Seguir explorando" onClick={close} />
      </div>
      <h2>{job.title ? `«${job.title}»` : "Creando tu cuento"}</h2>
      <div className="stage">
        <img className="place" alt="" src={`/art/world${job.worldId}.webp`} />
        <img className="who" alt="" src={job.draft?.avatar?.image_url || `/art/face${job.heroId}.webp`} />
        <img className="what" alt="" src={`/art/gift${job.giftId}.webp`} />
      </div>
      <div className="bar" role="progressbar" aria-label="Avance del cuento" aria-valuenow={Math.round(shown)} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${shown}%` }} />
      </div>
      <p>{list[turn % list.length]}</p>
      <footer>
        <Btn onClick={close}>Seguir explorando</Btn>
      </footer>
    </div>
  );
}
