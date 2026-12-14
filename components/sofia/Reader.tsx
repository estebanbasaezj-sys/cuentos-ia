"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Book } from "@/lib/books";
import type { ReaderPage } from "@/types";
import { useSofia } from "./SofiaProvider";
import { Btn, HeartBtn, Icon, RoundBtn } from "./ui";
import BookMenu from "./BookMenu";
import { useNarration } from "./useNarration";

/** Lector ilustrado: pasa páginas con botones, teclado o deslizando el dedo. */
export default function Reader({ initial }: { initial: Book }) {
  const { prefs, updatePrefs, isFavorite, toggleFavorite, close, setView, toast, dialogRef, refreshStories } = useSofia();
  const [book, setBook] = useState(initial);
  const [index, setIndex] = useState(() => Math.min(prefs.positions[initial.id] || 0, initial.pages.length - 1));
  const [menu, setMenu] = useState(false);
  const [painting, setPainting] = useState(false);
  const last = index === book.pages.length - 1;
  const missing = book.kind === "own" ? book.pics.filter((p) => !p).length : 0;

  // Recuerda la página para continuar después; al llegar al final vuelve a empezar
  useEffect(() => {
    updatePrefs(({ positions }) => {
      const next = { ...positions };
      if (last || index === 0) delete next[book.id];
      else next[book.id] = index;
      return { positions: next };
    });
  }, [book.id, index, last, updatePrefs]);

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
    onPage: setIndex,
    onRecord: record,
    onMessage: toast,
  });

  const move = useCallback(
    (step: number) => {
      const next = index + step;
      if (next < 0 || next >= book.pages.length) return;
      stop();
      setIndex(next);
    },
    [index, book.pages.length, stop]
  );

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [index, menu, dialogRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (menu || (e.target as HTMLElement).closest?.("input, textarea, select")) return;
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, menu]);

  const touch = useRef<{ x: number; y: number }>();

  // La siguiente ilustración queda lista antes de pasar la página
  const upcoming = book.pics[index + 1];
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

  if (menu) return <BookMenu book={book} missing={missing} onBack={() => setMenu(false)} onPaint={paintMissing} />;

  return (
    <div
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = touch.current.x - e.changedTouches[0].clientX;
        const dy = touch.current.y - e.changedTouches[0].clientY;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) move(Math.sign(dx));
      }}
    >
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
      <h2>{book.title}</h2>
      {index === 0 && book.credits && <p className="credits">{book.credits}</p>}
      <div className="spread">
        {book.pics[index] ? (
          <img
            alt=""
            src={book.pics[index]!}
            key={book.pics[index]}
            onError={(e) => {
              // Sin conexión o archivo perdido: un dibujo de la casa en vez de un hueco
              if (!e.currentTarget.src.endsWith(book.fallback)) e.currentTarget.src = book.fallback;
            }}
          />
        ) : (
          <div className="picture">
            <img alt="" src={book.fallback} />
            {missing > 0 && (
              <Btn icon="image" onClick={paintMissing} disabled={painting} aria-live="polite">
                {painting ? "Dibujando…" : "Crear ilustraciones"}
              </Btn>
            )}
          </div>
        )}
        <div aria-live="polite">{book.pages[index]}</div>
      </div>
      <footer>
        <Btn onClick={() => move(-1)} aria-label={index ? undefined : `Página 1 de ${book.pages.length}`}>
          {index ? "‹ Atrás" : `1 / ${book.pages.length}`}
        </Btn>
        <button
          className={`cta${state === "playing" ? " playing" : ""}${state === "loading" ? " spin" : ""}`}
          aria-label={state === "idle" ? "Escuchar el cuento" : "Detener narración"}
          onClick={() => void toggle()}
        >
          <Icon name={state === "idle" ? "headphones" : state === "loading" ? "refresh-cw" : "square"} />
          {state === "idle" ? "Escuchar" : state === "loading" ? "Preparando…" : "Detener"}
        </button>
        <Btn
          onClick={() => {
            if (!last) return move(1);
            if (book.kind === "guest") setView({ type: "gate", gate: { allowed: false, reason: "guest_saved", paywallType: "account" } });
            else close();
          }}
        >
          {last ? "Fin ✓" : "Siguiente ›"}
        </Btn>
      </footer>
      {index ? `${index + 1} / ${book.pages.length}` : ""}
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
