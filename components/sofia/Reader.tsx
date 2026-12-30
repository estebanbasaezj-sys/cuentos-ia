"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ownBook, type Book } from "@/lib/books";
import type { ReaderPage } from "@/types";
import { useSofia } from "./SofiaProvider";
import { Btn, HeartBtn, Icon, RoundBtn } from "./ui";
import BookMenu from "./BookMenu";
import FlipBook from "./FlipBook";
import { useNarration } from "./useNarration";

/** Cada cuánto se revisa si llegaron dibujos nuevos, y hasta cuándo. */
const LIVE_EVERY_MS = 2500;
const LIVE_FOR_MS = 6 * 60 * 1000;

/**
 * Lector ilustrado: un libro que se hojea con el dedo, el mouse, el teclado o los botones.
 * Si la IA todavía está dibujando, cada ilustración aparece en su página apenas está lista.
 */
export default function Reader({ initial }: { initial: Book }) {
  const { prefs, updatePrefs, isFavorite, toggleFavorite, close, setView, toast, refreshStories } = useSofia();
  const [book, setBook] = useState(initial);
  const n = book.pages.length;
  // -1 es la portada y n la página final. Un cuento empezado se retoma donde quedó.
  const [pos, setPos] = useState(() => {
    const saved = prefs.positions[initial.id];
    return saved && saved < initial.pages.length ? saved : -1;
  });
  const [menu, setMenu] = useState(false);
  const [painting, setPainting] = useState(false);
  const index = Math.max(0, Math.min(pos, n - 1));
  const missing = book.kind === "own" ? book.pics.filter((p) => !p).length : 0;

  // Recuerda la página para continuar después; al llegar al final vuelve a empezar
  useEffect(() => {
    updatePrefs(({ positions }) => {
      const next = { ...positions };
      if (pos <= 0 || pos >= n - 1) delete next[book.id];
      else next[book.id] = pos;
      return { positions: next };
    });
  }, [book.id, pos, n, updatePrefs]);

  // Dibujos en tiempo real: se revisa el cuento hasta que la IA termine
  useEffect(() => {
    if (!book.live) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const until = Date.now() + LIVE_FOR_MS;
    const check = async () => {
      try {
        const res = await fetch(`/api/stories/${book.id}`);
        const { story } = await res.json();
        if (!active) return;
        if (res.ok && story?.pages?.length) {
          const fresh = ownBook(story);
          const live = fresh.live && Date.now() < until;
          setBook((b) => ({ ...b, title: fresh.title, pics: fresh.pics, pageIds: fresh.pageIds, live }));
          if (!live) {
            void refreshStories();
            return;
          }
        }
      } catch {
        /* sin conexión: se reintenta */
      }
      if (active) timer = setTimeout(check, LIVE_EVERY_MS);
    };
    timer = setTimeout(check, 1200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [book.id, book.live, refreshStories]);

  const record = useCallback(async (): Promise<Book | null> => {
    try {
      const res = await fetch(`/api/stories/${book.id}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: prefs.voice }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(
          data.gate
            ? "Ya usaste las narraciones de hoy. Te lo leo con la voz de este equipo."
            : "No pudimos preparar la narración. Te lo leo con la voz de este equipo."
        );
        return null;
      }
      const audio = (data.pages as ReaderPage[]).map((p) => p.audio_url);
      const next = { ...book, audio };
      setBook((b) => ({ ...b, audio }));
      return next;
    } catch {
      toast("Sin conexión. Te lo leo con la voz de este equipo.");
      return null;
    }
  }, [book, prefs.voice, toast]);

  const { state, toggle, stop } = useNarration({
    book,
    index,
    speed: prefs.speed,
    onPage: setPos,
    onRecord: record,
    onMessage: toast,
  });

  const move = useCallback(
    (step: 1 | -1) => {
      const next = pos + step;
      if (next < -1 || next > n) return;
      stop();
      setPos(next);
    },
    [pos, n, stop]
  );

  const listen = () => {
    if (state !== "idle") return void toggle();
    const start = pos < 0 || pos >= n ? 0 : pos;
    setPos(start);
    void toggle(start);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (menu || (e.target as HTMLElement).closest?.("input, textarea, select")) return;
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, menu]);

  // La siguiente ilustración queda lista antes de pasar la página
  const upcoming = book.pics[pos + 1];
  useEffect(() => {
    if (upcoming) new Image().src = upcoming;
  }, [upcoming]);

  const paintMissing = async () => {
    setPainting(true);
    let failed = 0;
    let gated = false;
    await Promise.all(
      book.pics.map(async (pic, i) => {
        if (pic) return;
        try {
          const res = await fetch(`/api/stories/${book.id}/regenerate-image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pageId: book.pageIds?.[i] }),
          });
          const data = await res.json();
          if (data.gate) gated = true;
          if (!res.ok) throw new Error();
          setBook((b) => ({ ...b, pics: b.pics.map((p, j) => (j === i ? data.imageUrl : p)) }));
        } catch {
          failed += 1;
        }
      })
    );
    setPainting(false);
    void refreshStories();
    if (gated) toast("Ya usaste las ilustraciones de hoy. Mañana tendrás más.");
    else if (failed) toast("Faltaron algunos dibujos. Intenta de nuevo en un momento.");
  };

  const finish = () => {
    if (book.kind === "guest") setView({ type: "gate", gate: { allowed: false, reason: "guest_saved", paywallType: "account" } });
    else close();
  };

  if (menu) return <BookMenu book={book} missing={missing} onBack={() => setMenu(false)} onPaint={paintMissing} />;

  const atEnd = pos >= n;
  return (
    <div className="reader">
      <div className="row">
        <RoundBtn icon="x" label="Cerrar" onClick={close} />
        <RoundBtn icon="a-large-small" label="Cambiar tamaño de letra" aria-pressed={prefs.big} onClick={() => updatePrefs({ big: !prefs.big })} />
        <RoundBtn icon="moon" label="Modo noche" aria-pressed={prefs.night} onClick={() => updatePrefs({ night: !prefs.night })} />
        <RoundBtn icon="printer" label="Imprimir" onClick={() => window.print()} />
        {book.kind !== "shared" && (
          <HeartBtn on={isFavorite(book.id)} onToggle={() => toggleFavorite(book.id)} className="light round" />
        )}
        {(book.kind === "own" || book.kind === "guest") && (
          <RoundBtn
            icon="settings"
            label="Más opciones"
            onClick={() => {
              stop();
              setMenu(true);
            }}
          />
        )}
      </div>
      <h2 className="sr">{book.title}</h2>
      <FlipBook
        book={book}
        pos={pos}
        onMove={move}
        onPaint={!book.live && missing > 0 ? paintMissing : undefined}
        painting={painting}
        mute={prefs.mute}
        endActions={
          <Btn icon="rotate-ccw" onClick={() => setPos(-1)}>
            Leer otra vez
          </Btn>
        }
      />
      <p className="sr" aria-live="polite">
        {pos < 0 ? `Portada: ${book.title}` : atEnd ? "Fin del cuento" : `Página ${pos + 1}: ${book.pages[pos]}`}
      </p>
      <footer>
        <Btn onClick={() => move(-1)} disabled={pos < 0}>
          ‹ Atrás
        </Btn>
        <button
          className={`cta${state === "playing" ? " playing" : ""}${state === "loading" ? " spin" : ""}`}
          aria-label={state === "idle" ? "Escuchar el cuento" : "Detener narración"}
          onClick={listen}
        >
          <Icon name={state === "idle" ? "headphones" : state === "loading" ? "refresh-cw" : "square"} />
          {state === "idle" ? "Escuchar" : state === "loading" ? "Preparando…" : "Detener"}
        </button>
        <Btn onClick={() => (atEnd ? finish() : move(1))}>
          {pos < 0 ? "Abrir ›" : atEnd ? (book.kind === "guest" ? "Guardar ✓" : "Cerrar ✓") : "Siguiente ›"}
        </Btn>
      </footer>
      <p className="count">{pos >= 0 && !atEnd ? `${pos + 1} / ${n}` : ""}</p>
      {book.live && <p className="count live">Sofia sigue dibujando: las ilustraciones aparecen solas.</p>}
      <Paper book={book} />
    </div>
  );
}

/** Versión para imprimir: una página por hoja. */
function Paper({ book }: { book: Book }) {
  return createPortal(
    <div className="paper">
      {book.pages.map((text, i) => (
        <div key={i}>
          <h2>{book.title}</h2>
          <img alt="" src={book.pics[i] || book.fallback} />
          <p>{text}</p>
        </div>
      ))}
    </div>,
    document.body
  );
}
