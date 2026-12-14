"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TTSVoice } from "@/lib/openai";

export interface Preferences {
  avatar: number;
  mute: boolean;
  big: boolean;
  night: boolean;
  voice: TTSVoice;
  speed: number;
  favorites: string[];
  /** Página en la que quedó cada cuento sin terminar. */
  positions: Record<string, number>;
}

const DEFAULTS: Preferences = {
  avatar: 3,
  mute: false,
  big: false,
  night: false,
  voice: "nova",
  speed: 1,
  favorites: [],
  positions: {},
};

export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

type Patch = Partial<Preferences> | ((current: Preferences) => Partial<Preferences>);

/**
 * Preferencias de lectura. Con cuenta se guardan en el servidor; sin cuenta, en el navegador.
 * Cada familia tiene su propio espacio aunque compartan el equipo.
 */
export function usePreferences(userId: string | null | undefined) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const current = useRef(prefs);
  const owner = useRef<string | null | undefined>(undefined);
  const unsaved = useRef<Partial<Preferences>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!owner.current || !Object.keys(unsaved.current).length) return;
    const body = JSON.stringify(unsaved.current);
    unsaved.current = {};
    fetch("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, []);

  const apply = useCallback((next: Preferences) => {
    current.current = next;
    setPrefs(next);
    if (owner.current !== undefined) writeLocal(`sofia:${owner.current ?? "invitado"}`, next);
  }, []);

  useEffect(() => {
    if (userId === undefined) return; // la sesión todavía se está cargando
    owner.current = userId;
    const local = readLocal<Partial<Preferences>>(`sofia:${userId ?? "invitado"}`, {});
    apply({ ...DEFAULTS, ...local, ...unsaved.current });
    if (!userId) {
      unsaved.current = {};
      return;
    }

    fetch("/api/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && owner.current === userId) apply({ ...current.current, ...data.preferences, ...unsaved.current });
      })
      .catch(() => {});

    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
    };
  }, [userId, apply, flush]);

  const update = useCallback(
    (patch: Patch) => {
      const change = typeof patch === "function" ? patch(current.current) : patch;
      apply({ ...current.current, ...change });
      if (owner.current === null) return;
      unsaved.current = { ...unsaved.current, ...change };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [apply, flush]
  );

  return [prefs, update] as const;
}
