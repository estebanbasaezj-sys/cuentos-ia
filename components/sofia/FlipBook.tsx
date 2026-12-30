"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Book } from "@/lib/books";
import { Btn } from "./ui";

/**
 * Libro que se hojea. `pos` es lo que se lee: -1 la portada, 0… las páginas del cuento y
 * `pages.length` la página final. Al cambiar de a una, la hoja se da vuelta; también se puede
 * arrastrar con el dedo o el mouse, o tocar un lado del libro.
 *
 * Libro abierto (pantalla ancha): a la izquierda el dibujo y a la derecha su texto, siempre juntos.
 * Celular vertical: una página a la vez, con el dibujo arriba y su texto abajo.
 */

const TURN_MS = 720;

interface Turn {
  dir: 1 | -1;
  from: number;
  angle: number;
  animate: boolean;
  /** Al terminar la animación, ¿la hoja quedó dada vuelta o volvió a su lugar? */
  commit: boolean;
}

function useWide(): boolean {
  const query = "(min-width: 700px), (min-width: 540px) and (orientation: landscape)";
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function FlipBook({
  book,
  pos,
  onMove,
  onPaint,
  painting,
  mute,
  endActions,
}: {
  book: Book;
  pos: number;
  onMove: (step: 1 | -1) => void;
  /** Crea las ilustraciones que faltan, si se puede. */
  onPaint?: () => void;
  painting?: boolean;
  mute?: boolean;
  /** Botones de la página final. */
  endActions?: ReactNode;
}) {
  const wide = useWide();
  const reduced = useReducedMotion();
  const n = book.pages.length;
  const [shown, setShown] = useState(pos);
  const [turn, setTurn] = useState<Turn | null>(null);
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null);
  const sound = useRef<HTMLAudioElement>();

  const rustle = useCallback(() => {
    if (mute) return;
    try {
      sound.current ??= Object.assign(new Audio("/sounds/page-flip.mp3"), { volume: 0.3 });
      sound.current.currentTime = 0;
      void sound.current.play().catch(() => {});
    } catch {
      /* sin sonido */
    }
  }, [mute]);

  // Sigue a `pos`: de a una página, con la hoja que se da vuelta; si salta más, va directo
  useEffect(() => {
    if (turn || pos === shown) return;
    if (Math.abs(pos - shown) !== 1 || reduced) {
      setShown(pos);
      return;
    }
    const dir = pos > shown ? 1 : -1;
    rustle();
    setTurn({ dir, from: shown, angle: dir === 1 ? 0 : -180, animate: false, commit: true });
  }, [pos, shown, turn, reduced, rustle]);

  // Primero se dibuja la hoja en su punto de partida y en el cuadro siguiente empieza a girar
  useEffect(() => {
    if (!turn || turn.animate) return;
    if (drag.current) return; // la mueve el dedo
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        setTurn((t) => t && { ...t, animate: true, angle: t.dir === 1 ? -180 : 0 })
      )
    );
    return () => cancelAnimationFrame(frame);
  }, [turn]);

  const settle = useCallback(() => {
    const t = turnRef.current;
    if (!t) return;
    if (t.commit) setShown(t.from + t.dir);
    setTurn(null);
  }, []);

  // Si la animación no avisa que terminó (pestaña oculta, por ejemplo), igual se completa
  useEffect(() => {
    if (!turn?.animate) return;
    const timer = setTimeout(settle, TURN_MS + 250);
    return () => clearTimeout(timer);
  }, [turn, settle]);

  // --- Caras del libro -----------------------------------------------------

  const picture = (i: number) => {
    const src = book.pics[i];
    const key = `${i}:${src}`;
    if (src && !broken.has(key)) {
      return (
        <img
          alt=""
          src={src}
          draggable={false}
          onError={() => setBroken((b) => new Set(b).add(key))}
        />
      );
    }
    return (
      <div className={`painting${book.live ? " live" : ""}`}>
        <img alt="" src={book.fallback} draggable={false} />
        {book.live ? (
          <p>
            <span className="brush" aria-hidden="true" />
            Pintando esta página…
          </p>
        ) : onPaint ? (
          <Btn icon="image" onClick={onPaint} disabled={painting}>
            {painting ? "Dibujando…" : "Crear ilustraciones"}
          </Btn>
        ) : null}
      </div>
    );
  };

  const words = (i: number) => (
    <div className="words">
      <p>{book.pages[i]}</p>
      <small>{i + 1}</small>
    </div>
  );

  const cover = (
    <div className="face-cover">
      {picture(0)}
      <div className="title">
        <h3>{book.title}</h3>
        {book.credits && <p>{book.credits}</p>}
      </div>
    </div>
  );

  const end = (
    <div className="face-end">
      <p className="fin">Fin</p>
      <p>Creado con Sofia</p>
      {endActions}
    </div>
  );

  /** Cara número f del libro. Ancho: portada, dibujo 1, texto 1, dibujo 2… Angosto: portada, página 1… */
  const face = (f: number): ReactNode => {
    if (f === 0) return cover;
    if (wide) {
      if (f === 2 * n + 1) return end;
      if (f < 1 || f > 2 * n + 1) return null;
      const i = Math.floor((f - 1) / 2);
      return (f - 1) % 2 === 0 ? <div className="face-pic">{picture(i)}</div> : <div className="face-text">{words(i)}</div>;
    }
    if (f === n + 1) return end;
    if (f < 1 || f > n + 1) return null;
    return (
      <div className="face-page">
        <div className="pic">{picture(f - 1)}</div>
        {words(f - 1)}
      </div>
    );
  };

  // Qué se ve en cada lugar del libro, con o sin una hoja girando
  const s = shown + 1;
  let left: ReactNode = null;
  let right: ReactNode;
  let front: ReactNode = null;
  let back: ReactNode = null;
  if (wide) {
    if (turn?.dir === 1) {
      left = face(2 * s - 1);
      right = face(2 * s + 2);
      front = face(2 * s);
      back = face(2 * s + 1);
    } else if (turn?.dir === -1) {
      left = face(2 * s - 3);
      right = face(2 * s);
      front = face(2 * s - 2);
      back = face(2 * s - 1);
    } else {
      left = s >= 1 ? face(2 * s - 1) : null;
      right = face(2 * s);
    }
  } else if (turn?.dir === 1) {
    right = face(s + 1);
    front = face(s);
  } else if (turn?.dir === -1) {
    right = face(s);
    front = face(s - 1);
  } else {
    right = face(s);
  }
  if (!wide && turn) back = <div className="face-back" />;

  // Libro cerrado: la portada (o la última página) queda al centro
  const target = turn ? turn.from + turn.dir : shown;
  const shift = !wide ? 0 : target < 0 ? -25 : target >= n ? 25 : 0;

  // --- Gestos --------------------------------------------------------------

  const canGo = (dir: 1 | -1) => shown + dir >= -1 && shown + dir <= n;

  const onPointerDown = (e: React.PointerEvent) => {
    if (turn || (e.target as HTMLElement).closest("button, a")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = stage.current;
    if (!d || d.id !== e.pointerId || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      const dir = dx < 0 ? 1 : -1;
      if (!canGo(dir)) return;
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      rustle();
      setTurn({ dir, from: shown, angle: dir === 1 ? 0 : -180, animate: false, commit: false });
    }
    const width = el.clientWidth / (wide ? 2 : 1);
    setTurn((t) => {
      if (!t) return t;
      const progress = Math.max(0, Math.min(1, (t.dir === 1 ? -dx : dx) / width));
      return { ...t, angle: t.dir === 1 ? -180 * progress : -180 * (1 - progress) };
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      // Un toque: lado izquierdo, atrás; lado derecho, adelante
      const el = stage.current;
      if (!el || (e.target as HTMLElement).closest("button, a")) return;
      const box = el.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width;
      const dir = x < (wide ? 0.5 : 0.35) ? -1 : 1;
      if (canGo(dir)) onMove(dir);
      return;
    }
    const t = turnRef.current;
    if (!t) return;
    const progress = t.dir === 1 ? -t.angle / 180 : 1 + t.angle / 180;
    const done = progress > 0.28;
    const finished = t.dir === 1 ? -180 : 0;
    const start = t.dir === 1 ? 0 : -180;
    // Si ya estaba en su lugar no hay animación que avise: el temporizador de respaldo la termina
    setTurn({ ...t, animate: true, commit: done, angle: done ? finished : start });
    if (done) onMove(t.dir);
  };

  return (
    <div className={`flip ${wide ? "two" : "one"}`}>
      <div
        ref={stage}
        className="flip-stage"
        style={{ transform: `translateX(${shift}%)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setTurn((t) => t && { ...t, animate: true, commit: false, angle: t.dir === 1 ? 0 : -180 });
        }}
      >
        {wide && <div className="slot left">{left}</div>}
        <div className="slot right">{right}</div>
        {turn && (
          <div
            className="leaf"
            style={{
              transform: `rotateY(${turn.angle}deg)`,
              transition: turn.animate ? `transform ${TURN_MS}ms cubic-bezier(.45,.05,.3,1)` : "none",
            }}
            onTransitionEnd={(e) => e.target === e.currentTarget && settle()}
          >
            <div className="face front">{front}</div>
            <div className="face back">{back}</div>
          </div>
        )}
      </div>
    </div>
  );
}
