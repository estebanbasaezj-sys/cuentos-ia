// Un «libro» es lo que muestra el lector, venga de donde venga.
import { DEFAULT_SPELL, HEROES, TALES, WORLDS, art, fillMarks, guestPics } from "./catalog";
import type { ReaderPage, Story, StoryCast, StoryWithPages } from "@/types";

export interface Book {
  id: string;
  kind: "tale" | "guest" | "own" | "shared";
  title: string;
  pages: string[];
  pics: (string | null)[];
  /** Dibujo de la casa que se muestra cuando falta una ilustración. */
  fallback: string;
  audio?: (string | null)[];
  pageIds?: string[];
  credits?: string;
  /** La IA todavía está dibujando: las ilustraciones van apareciendo mientras se lee. */
  live?: boolean;
}

/** Cuento de invitado tal como lo firmó el servidor, más lo que la familia escribió en su equipo. */
export interface GuestEntry {
  story: {
    id: string;
    heroId: number;
    worldId: number;
    giftId: number;
    length: "breve" | "normal";
    title: string;
    pages: string[];
  };
  signature: string;
  nickname?: string;
  spell?: string;
}

export const taleBooks: Book[] = TALES.map((t) => ({ ...t, kind: "tale", fallback: t.pics[0] }));

export function guestBook({ story, nickname, spell }: GuestEntry): Book {
  const name = nickname || HEROES[story.heroId];
  const words = spell || DEFAULT_SPELL;
  return {
    id: story.id,
    kind: "guest",
    title: fillMarks(story.title, name, words),
    pages: story.pages.map((p) => fillMarks(p, name, words)),
    pics: guestPics(story.heroId, story.worldId, story.giftId, story.length),
    fallback: art(`world${story.worldId}`),
  };
}

export function parseTraits(traits: string | null | undefined): {
  cast?: StoryCast;
  authorName?: string;
  dedication?: string;
} {
  try {
    return traits ? JSON.parse(traits) : {};
  } catch {
    return {};
  }
}

const THEME_ART: Record<string, string> = {
  aventura: "world5",
  amistad: "tale3",
  naturaleza: "world0",
  espacio: "world1",
  animales: "tale0",
  noche: "world8",
  fantasia: "world3",
};

/** Portada de un cuento que todavía no tiene ilustraciones propias. */
export function houseCover(story: Pick<Story, "theme" | "traits">): string {
  const cast = parseTraits(story.traits).cast;
  if (cast) return art(`world${cast.worldId}`);
  const world = WORLDS.findIndex((w) => w === story.theme);
  return art(world >= 0 ? `world${world}` : THEME_ART[story.theme] || "tale1");
}

function credits(traits: ReturnType<typeof parseTraits>): string | undefined {
  const parts = [
    traits.authorName && `Un cuento de ${traits.authorName}`,
    traits.dedication && `«${traits.dedication}»`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

export function storyBook(
  story: Pick<Story, "id" | "title" | "theme" | "traits"> & Partial<Pick<Story, "status">>,
  pages: ReaderPage[],
  kind: "own" | "shared"
): Book {
  return {
    id: story.id,
    kind,
    title: story.title || "Mi cuento",
    pages: pages.map((p) => p.text),
    pics: pages.map((p) => p.image_url),
    audio: pages.map((p) => p.audio_url),
    pageIds: pages.map((p) => p.id),
    fallback: houseCover(story),
    credits: credits(parseTraits(story.traits)),
    live: story.status === "queued" || story.status === "generating_text" || story.status === "generating_images",
  };
}

export const ownBook = (story: StoryWithPages) => storyBook(story, story.pages, "own");
