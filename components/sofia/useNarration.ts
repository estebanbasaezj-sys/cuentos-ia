"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Book } from "@/lib/books";

export type NarrationState = "idle" | "loading" | "playing";

/** Silencio de una muestra: al sonar dentro del toque, iOS permite reproducir después sin otro toque. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

async function spanishVoice(): Promise<SpeechSynthesisVoice | undefined> {
  const synth = window.speechSynthesis;
  if (!synth) return undefined;
  if (!synth.getVoices().length) {
    // Algunos navegadores cargan la lista de voces después de abrir la página
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 900);
      synth.addEventListener("voiceschanged", () => { clearTimeout(timer); done(); }, { once: true });
    });
  }
  // Solo voces del equipo: el texto del cuento no sale a otro servicio
  const voices = synth.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith("es"));
  return voices.find((v) => v.lang === "es-CL") || voices.find((v) => v.lang === "es-MX") || voices[0];
}

interface Options {
  book: Book;
  index: number;
  speed: number;
  onPage: (index: number) => void;
  /** Pide al servidor la narración que falta. Devuelve el libro con audio, o null si no se pudo. */
  onRecord?: () => Promise<Book | null>;
  onMessage: (text: string) => void;
}

/** Lee el cuento en voz alta y pasa las páginas solo, hasta el final. */
export function useNarration({ book, index, speed, onPage, onRecord, onMessage }: Options) {
  const [state, setState] = useState<NarrationState>("idle");
  const cycle = useRef(0);
  const player = useRef<HTMLAudioElement>();
  const gap = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef({ book, speed, onPage, onRecord, onMessage });
  latest.current = { book, speed, onPage, onRecord, onMessage };

  const stop = useCallback(() => {
    cycle.current += 1;
    clearTimeout(gap.current);
    if (player.current) {
      player.current.onended = null;
      player.current.onerror = null;
      player.current.pause();
    }
    window.speechSynthesis?.cancel();
    setState("idle");
  }, []);

  const play = useCallback(
    async (page: number, current: Book) => {
      const turn = ++cycle.current;
      const active = () => turn === cycle.current;
      setState("playing");

      const next = () => {
        if (!active()) return;
        if (page >= current.pages.length - 1) return stop();
        gap.current = setTimeout(() => {
          if (!active()) return;
          latest.current.onPage(page + 1);
          void play(page + 1, current);
        }, 680);
      };

      const deviceVoice = async () => {
        const voice = await spanishVoice();
        if (!active()) return;
        if (!voice) {
          stop();
          latest.current.onMessage("Este equipo no tiene una voz en español. Prueba abrir el cuento en otro navegador.");
          return;
        }
        const speech = new SpeechSynthesisUtterance((page ? "" : `${current.title}. `) + current.pages[page]);
        speech.voice = voice;
        speech.lang = voice.lang;
        speech.rate = 0.9 * latest.current.speed;
        speech.pitch = 1.04;
        speech.onend = next;
        speech.onerror = () => active() && stop();
        window.speechSynthesis.speak(speech);
      };

      const url = current.audio?.[page];
      if (!url) return deviceVoice();

      const audio = (player.current ??= new Audio());
      audio.onended = next;
      audio.onerror = () => active() && void deviceVoice();
      audio.src = url;
      audio.defaultPlaybackRate = latest.current.speed;
      audio.playbackRate = latest.current.speed;
      audio.play().catch((err: Error) => {
        if (!active() || err.name !== "NotAllowedError") return; // los demás fallos llegan por onerror
        stop();
        latest.current.onMessage("¡Listo! Toca «Escuchar» para empezar.");
      });
    },
    [stop]
  );

  /** Empieza a leer desde `start` (por defecto, la página a la vista) o detiene la lectura. */
  const toggle = useCallback(async (start?: number) => {
    if (state !== "idle") return stop();
    let current = latest.current.book;

    if (!player.current) {
      player.current = new Audio(SILENCE);
      player.current.play().catch(() => {});
    }
    if (current.kind === "own" && latest.current.onRecord && current.audio?.some((a) => !a)) {
      const turn = ++cycle.current;
      setState("loading");
      const recorded = await latest.current.onRecord();
      if (turn !== cycle.current) return;
      current = recorded ?? current; // sin grabación, lee la voz del equipo
    }
    void play(start ?? index, current);
  }, [state, stop, play, index]);

  useEffect(() => {
    if (player.current) player.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => stop, [stop]);

  return { state, toggle, stop };
}
