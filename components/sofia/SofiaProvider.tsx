"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { getSession, useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import type { Avatar, GateResult, Story, UsageInfo } from "@/types";
import { GIFTS, HEROES, WORLDS, type StoryLength } from "@/lib/catalog";
import { guestBook, ownBook, taleBooks, type Book, type GuestEntry } from "@/lib/books";
import { readLocal, usePreferences, writeLocal, type Preferences } from "./usePreferences";
import SofiaDialog from "./SofiaDialog";

export interface FamilyOptions {
  age: string;
  tone: string;
  artStyle: string;
  colorPalette: string;
  pet: string;
  color: string;
  author: string;
  dedication: string;
}

/** Lo que se elige en el creador de cuentos. */
export interface Draft {
  heroId: number;
  worldId: number;
  giftId: number;
  nickname: string;
  spell: string;
  length: StoryLength;
  /** De qué quiere la familia que trate el cuento. */
  idea?: string;
  /** Protagonista creado con una foto: reemplaza al personaje de la casa. */
  avatar?: Avatar;
  family?: FamilyOptions;
}

export interface Job {
  id: string | null;
  kind: "own" | "guest";
  /** No existe si la familia volvió a un cuento que se estaba creando en otra visita. */
  draft?: Draft;
  heroId: number;
  worldId: number;
  giftId: number;
  status: "working" | "failed";
  stage: Story["status"];
  progress: number;
  title?: string | null;
  error?: string;
}

export type View =
  | { type: "wizard"; world?: number; draft?: Draft }
  | { type: "making" }
  | { type: "reader"; book: Book }
  | { type: "opening" }
  | { type: "profile" }
  | { type: "gate"; gate: GateResult }
  | { type: "failed"; story: Story };

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface SofiaContext {
  userId: string | null | undefined;
  userName: string | null | undefined;
  prefs: Preferences;
  updatePrefs: ReturnType<typeof usePreferences>[1];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  usage: UsageInfo | null;
  isPremium: boolean;
  stories: Story[] | null;
  storiesError: boolean;
  refreshStories: () => Promise<void>;
  guestEntries: GuestEntry[];
  removeGuestEntries: (ids: string[]) => void;
  view: View | null;
  setView: (view: View | null) => void;
  close: () => void;
  dialogRef: RefObject<HTMLDialogElement>;
  start: (world?: number, draft?: Draft) => void;
  surprise: () => void;
  create: (draft: Draft) => void;
  job: Job | null;
  openBook: (book: Book) => void;
  openStory: (id: string) => Promise<void>;
  followStory: (story: Pick<Story, "id" | "traits"> | string) => void;
  toast: (text: string, action?: Toast["action"]) => void;
  currentToast: Toast | null;
  dismissToast: () => void;
  chime: () => void;
}

const Context = createContext<SofiaContext | null>(null);

export function useSofia(): SofiaContext {
  const value = useContext(Context);
  if (!value) throw new Error("useSofia necesita <SofiaProvider>");
  return value;
}

const GUEST_BOOKS = "sofia:cuentos";
const DRAFT = "sofia:borrador";
const random = (n: number) => Math.floor(Math.random() * n);

/** Recupera lo que se estaba creando antes de ir a registrarse. */
export function takeDraft(): Draft | undefined {
  try {
    const saved = sessionStorage.getItem(DRAFT);
    sessionStorage.removeItem(DRAFT);
    return saved ? JSON.parse(saved) : undefined;
  } catch {
    return undefined;
  }
}

function castOf(traits: string | null | undefined) {
  try {
    return traits ? JSON.parse(traits).cast : undefined;
  } catch {
    return undefined;
  }
}

export function SofiaProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const userId =
    status === "loading" ? undefined : ((session?.user as { id?: string } | undefined)?.id ?? null);

  const [prefs, updatePrefs] = usePreferences(userId);
  const [view, setView] = useState<View | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [stories, setStories] = useState<Story[] | null>(null);
  const [storiesError, setStoriesError] = useState(false);
  const [guestEntries, setGuestEntries] = useState<GuestEntry[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [currentToast, setCurrentToast] = useState<Toast | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  // --- Mensajes y efectos ---------------------------------------------------

  const toast = useCallback((text: string, action?: Toast["action"]) => {
    setCurrentToast({ id: Date.now() + Math.random(), text, action });
  }, []);
  const dismissToast = useCallback(() => setCurrentToast(null), []);

  useEffect(() => {
    if (!currentToast) return;
    const timer = setTimeout(dismissToast, currentToast.action ? 12_000 : 5_000);
    return () => clearTimeout(timer);
  }, [currentToast, dismissToast]);

  const audio = useRef<AudioContext>();
  const muted = useRef(prefs.mute);
  muted.current = prefs.mute;
  const chime = useCallback(() => {
    if (muted.current) return;
    try {
      const ctx = (audio.current ??= new AudioContext());
      void ctx.resume();
      const tone = ctx.createOscillator();
      const volume = ctx.createGain();
      const now = ctx.currentTime;
      tone.frequency.value = 660;
      tone.frequency.setValueAtTime(880, now + 0.09);
      volume.gain.value = 0.065;
      volume.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      tone.connect(volume).connect(ctx.destination);
      tone.start();
      tone.stop(now + 0.4);
    } catch {
      /* sin sonido */
    }
  }, []);

  // --- Datos de la familia --------------------------------------------------

  const refreshStories = useCallback(async () => {
    try {
      const res = await fetch("/api/stories");
      if (!res.ok) throw new Error();
      setStories((await res.json()).stories || []);
      setStoriesError(false);
    } catch {
      setStoriesError(true);
    }
  }, []);

  const refreshUsage = useCallback(() => {
    fetch("/api/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then(setUsage)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setStories(null);
    setUsage(null);
    setJob(null);
    if (!userId) return;
    void refreshStories();
    refreshUsage();
  }, [userId, refreshStories, refreshUsage]);

  useEffect(() => setGuestEntries(readLocal<GuestEntry[]>(GUEST_BOOKS, [])), []);

  const removeGuestEntries = useCallback((ids: string[]) => {
    const rest = readLocal<GuestEntry[]>(GUEST_BOOKS, []).filter((e) => !ids.includes(e.story.id));
    writeLocal(GUEST_BOOKS, rest);
    setGuestEntries(rest);
  }, []);

  const isFavorite = useCallback((id: string) => prefs.favorites.includes(id), [prefs.favorites]);
  const toggleFavorite = useCallback(
    (id: string) =>
      updatePrefs(({ favorites }) => ({
        favorites: favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites].slice(0, 500),
      })),
    [updatePrefs]
  );

  // --- Ventana --------------------------------------------------------------

  const close = useCallback(() => {
    setView(null);
    // Estas direcciones solo existen para abrir la ventana
    if (/^\/(cuento|generando)\/[^/]+$/.test(pathname)) router.replace("/biblioteca", { scroll: false });
    if (pathname === "/crear") router.replace("/", { scroll: false });
  }, [pathname, router]);

  const openBook = useCallback((book: Book) => setView({ type: "reader", book }), []);

  const openStory = useCallback(
    async (id: string) => {
      setView({ type: "opening" });
      try {
        const res = await fetch(`/api/stories/${id}`);
        const { story } = await res.json();
        if (!res.ok || !story?.pages?.length) throw new Error();
        if (viewRef.current?.type === "opening") setView({ type: "reader", book: ownBook(story) });
      } catch {
        if (viewRef.current?.type !== "opening") return;
        close();
        toast("No pudimos abrir ese cuento. Intenta de nuevo.");
      }
    },
    [close, toast]
  );

  const start = useCallback(
    (world?: number, draft?: Draft) => {
      chime();
      setView({ type: "wizard", world, draft });
    },
    [chime]
  );

  // --- Crear un cuento ------------------------------------------------------

  const createAsGuest = useCallback(
    async (draft: Draft) => {
      const { heroId, worldId, giftId } = draft;
      const length = draft.length === "breve" ? "breve" : "normal";
      setJob({ id: null, kind: "guest", draft, heroId, worldId, giftId, status: "working", stage: "generating_text", progress: 8 });
      setView({ type: "making" });
      try {
        const res = await fetch("/api/guest/story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ heroId, worldId, giftId, length, idea: draft.idea || undefined }),
          signal: AbortSignal.timeout(110_000),
        });
        const data = await res.json();
        if (data.gate) {
          try {
            sessionStorage.setItem(DRAFT, JSON.stringify(draft));
          } catch {
            /* se podrá elegir de nuevo */
          }
          setJob(null);
          setView({ type: "gate", gate: data.gate });
          return;
        }
        if (!res.ok) throw new Error(data.error);

        const entry: GuestEntry = { ...data, nickname: draft.nickname, spell: draft.spell };
        const entries = [entry, ...readLocal<GuestEntry[]>(GUEST_BOOKS, [])].slice(0, 30);
        setGuestEntries(entries);
        if (!writeLocal(GUEST_BOOKS, entries)) toast("Este navegador no permite guardar tus cuentos.");
        setJob(null);
        chime();
        const book = guestBook(entry);
        if (viewRef.current?.type === "making") openBook(book);
        else toast(`«${book.title}» está listo`, { label: "Leer", run: () => openBook(book) });
      } catch (err) {
        const message = (err as Error).name === "TimeoutError" || err instanceof TypeError ? undefined : (err as Error).message;
        setJob((j) => j && { ...j, status: "failed", error: message || "No pudimos conectar. Revisa tu internet e intenta de nuevo." });
      }
    },
    [chime, openBook, toast]
  );

  const createWithAccount = useCallback(
    async (draft: Draft) => {
      const { heroId, worldId, giftId, family, avatar } = draft;
      setJob({ id: null, kind: "own", draft, heroId, worldId, giftId, status: "working", stage: "queued", progress: 3 });
      setView({ type: "making" });
      const post = (url: string, body: unknown) =>
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      try {
        const res = await post("/api/stories", {
          childName: draft.nickname || avatar?.name || HEROES[heroId],
          childAgeGroup: family?.age || "3-5",
          theme: WORLDS[worldId],
          tone: family?.tone || "divertido",
          length: draft.length,
          artStyle: family?.artStyle || "sofia",
          colorPalette: family?.colorPalette || undefined,
          authorName: family?.author || undefined,
          dedication: family?.dedication || undefined,
          traits: { mascota: family?.pet || undefined, colorFavorito: family?.color || undefined },
          cast: {
            heroId,
            worldId,
            giftId,
            spell: draft.spell || undefined,
            idea: draft.idea || undefined,
            avatarId: avatar?.id,
          },
        });
        const data = await res.json();
        if (data.gate) {
          setJob(null);
          setView({ type: "gate", gate: data.gate });
          return;
        }
        if (!res.ok) throw new Error(data.error);

        const started = await post("/api/generate", { storyId: data.storyId });
        if (!started.ok) throw new Error((await started.json().catch(() => ({}))).error);
        setJob((j) => j && { ...j, id: data.storyId, stage: "generating_text", progress: 6 });
        void refreshStories();
      } catch (err) {
        const message = err instanceof TypeError ? undefined : (err as Error).message;
        setJob((j) => j && { ...j, status: "failed", error: message || "No pudimos conectar. Revisa tu internet e intenta de nuevo." });
      }
    },
    [refreshStories]
  );

  const busy = useRef(false);
  const create = useCallback(
    async (draft: Draft) => {
      if (busy.current) return setView({ type: "making" });
      busy.current = true;
      try {
        const signedIn = userId === undefined ? !!(await getSession())?.user : !!userId;
        await (signedIn ? createWithAccount(draft) : createAsGuest(draft));
      } finally {
        busy.current = false;
      }
    },
    [userId, createAsGuest, createWithAccount]
  );

  const surprise = useCallback(() => {
    chime();
    void create({
      heroId: random(HEROES.length),
      worldId: random(WORLDS.length),
      giftId: random(GIFTS.length),
      nickname: "",
      spell: "",
      length: "normal",
    });
  }, [chime, create]);

  const followStory = useCallback((story: Pick<Story, "id" | "traits"> | string) => {
    const id = typeof story === "string" ? story : story.id;
    const cast = typeof story === "string" ? undefined : castOf(story.traits);
    setJob((j) =>
      j?.id === id
        ? j
        : {
            id,
            kind: "own",
            heroId: cast?.heroId ?? 0,
            worldId: cast?.worldId ?? 0,
            giftId: cast?.giftId ?? 2,
            status: "working",
            stage: "queued",
            progress: 5,
          }
    );
    setView({ type: "making" });
  }, []);

  // Sigue la creación aunque la familia cierre la ventana y siga explorando
  const followedId = job?.kind === "own" && job.status === "working" ? job.id : null;
  useEffect(() => {
    if (!followedId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      try {
        const res = await fetch(`/api/generate/status/${followedId}`);
        if (!active) return;
        if (res.status === 401 || res.status === 404) {
          setJob((j) => j && { ...j, status: "failed", error: "No encontramos ese cuento." });
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.status === "ready") {
          setJob(null);
          chime();
          void refreshStories();
          refreshUsage();
          if (viewRef.current?.type === "making") void openStory(followedId);
          else toast(`«${data.title}» está listo`, { label: "Leer", run: () => void openStory(followedId) });
          return;
        }
        // El texto ya está: el libro se abre y los dibujos aparecen mientras se lee
        if (res.ok && data.status === "generating_images" && viewRef.current?.type === "making") {
          setJob(null);
          void refreshStories();
          void openStory(followedId);
          return;
        }
        if (res.ok && data.status === "failed") {
          setJob((j) => j && { ...j, status: "failed", error: data.error });
          void refreshStories();
          refreshUsage();
          return;
        }
        if (res.ok) setJob((j) => j && { ...j, stage: data.status, progress: data.progress, title: data.title });
      } catch {
        /* sin conexión: se reintenta */
      }
      if (active) timer = setTimeout(check, 2000);
    };
    timer = setTimeout(check, 1500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [followedId, chime, openStory, refreshStories, refreshUsage, toast]);

  const value = useMemo<SofiaContext>(
    () => ({
      userId,
      userName: session?.user?.name,
      prefs,
      updatePrefs,
      isFavorite,
      toggleFavorite,
      usage,
      isPremium: usage?.planType === "premium",
      stories,
      storiesError,
      refreshStories,
      guestEntries,
      removeGuestEntries,
      view,
      setView,
      close,
      dialogRef,
      start,
      surprise,
      create,
      job,
      openBook,
      openStory,
      followStory,
      toast,
      currentToast,
      dismissToast,
      chime,
    }),
    [
      userId, session?.user?.name, prefs, updatePrefs, isFavorite, toggleFavorite, usage, stories, storiesError,
      refreshStories, guestEntries, removeGuestEntries, view, close, start, surprise, create, job, openBook,
      openStory, followStory, toast, currentToast, dismissToast, chime,
    ]
  );

  return (
    <Context.Provider value={value}>
      {children}
      <SofiaDialog />
    </Context.Provider>
  );
}

/** Todos los libros que esta familia puede abrir sin pedirlos al servidor. */
export function useLocalBooks(): Book[] {
  const { guestEntries } = useSofia();
  return useMemo(() => [...guestEntries.map(guestBook), ...taleBooks], [guestEntries]);
}
