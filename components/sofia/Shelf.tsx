"use client";

import { useState, type ReactNode } from "react";
import { houseCover, type Book } from "@/lib/books";
import type { Story } from "@/types";
import { useLocalBooks, useSofia } from "./SofiaProvider";
import { Btn, HeartBtn, Icon, LinkBtn, Tile } from "./ui";

export const BookGrid = ({ children }: { children: ReactNode }) => <div className="grid books">{children}</div>;

function Shelf({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  const { start } = useSofia();
  return (
    <section className="w">
      <div className="row">
        <h2>
          <Icon name={icon} size={36} />
          {title}
        </h2>
        <Btn onClick={() => start()}>+ Crear</Btn>
      </div>
      {children}
    </section>
  );
}

function Resume({ id }: { id: string }) {
  const { prefs } = useSofia();
  const page = prefs.positions[id];
  return page ? <div className="tag">Sigue en la {page + 1}</div> : null;
}

export function BookTile({ book }: { book: Book }) {
  const { openBook, isFavorite, toggleFavorite } = useSofia();
  return (
    <article>
      <Tile label={book.title} src={book.pics[0] || book.fallback} onClick={() => openBook(book)} />
      <Resume id={book.id} />
      <HeartBtn on={isFavorite(book.id)} onToggle={() => toggleFavorite(book.id)} />
    </article>
  );
}

function StoryTile({ story }: { story: Story }) {
  const { openStory, followStory, setView, isFavorite, toggleFavorite } = useSofia();
  const src = story.cover_url || houseCover(story);

  if (story.status === "failed") {
    return (
      <article>
        <Tile label="No se terminó" src={src} className="dim" onClick={() => setView({ type: "failed", story })} />
      </article>
    );
  }
  if (story.status !== "ready") {
    return (
      <article>
        <Tile label={story.title || "Creando…"} src={src} className="busy" onClick={() => followStory(story)} />
        <div className="tag">Creando…</div>
      </article>
    );
  }
  return (
    <article>
      <Tile label={story.title || "Mi cuento"} src={src} onClick={() => void openStory(story.id)} />
      <Resume id={story.id} />
      <HeartBtn on={isFavorite(story.id)} onToggle={() => toggleFavorite(story.id)} />
    </article>
  );
}

const Loading = () => (
  <BookGrid>
    {[0, 1, 2, 3].map((i) => (
      <div className="ghost" key={i} aria-hidden="true" />
    ))}
  </BookGrid>
);

function LoadError() {
  const { refreshStories } = useSofia();
  return (
    <div className="note error" role="alert">
      <p>No pudimos cargar tus cuentos. Revisa tu conexión.</p>
      <Btn onClick={() => void refreshStories()}>Reintentar</Btn>
    </div>
  );
}

/** Lleva a la cuenta los cuentos creados antes de registrarse, solo si la familia lo pide. */
function ImportNote() {
  const { guestEntries, removeGuestEntries, refreshStories, toast, setView } = useSofia();
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (!guestEntries.length || hidden) return null;

  const save = async () => {
    setBusy(true);
    const done: string[] = [];
    let problem = "";
    for (const entry of guestEntries) {
      try {
        const res = await fetch("/api/stories/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            story: entry.story,
            signature: entry.signature,
            nickname: entry.nickname || undefined,
            spell: entry.spell || undefined,
          }),
        });
        const data = await res.json();
        if (data.gate) {
          setView({ type: "gate", gate: data.gate });
          break;
        }
        if (!res.ok) throw new Error(data.error);
        done.push(entry.story.id);
      } catch (err) {
        problem = err instanceof TypeError ? "Se cortó la conexión. Intenta de nuevo." : (err as Error).message;
      }
    }
    if (done.length) {
      removeGuestEntries(done);
      await refreshStories();
    }
    setBusy(false);
    if (problem) toast(problem);
  };

  const n = guestEntries.length;
  return (
    <div className="note">
      <p>
        {n === 1 ? "Hay un cuento creado sin cuenta" : `Hay ${n} cuentos creados sin cuenta`} en este navegador.
        ¿{n === 1 ? "Lo guardamos" : "Los guardamos"} en la tuya?
      </p>
      <Btn onClick={save} disabled={busy}>{busy ? "Guardando…" : "Sí, guardar"}</Btn>
      <Btn look="more" onClick={() => setHidden(true)}>Ahora no</Btn>
    </div>
  );
}

export function Library() {
  const { userId, stories, storiesError, usage, isPremium } = useSofia();
  const guests = useLocalBooks().filter((b) => b.kind === "guest");
  const [search, setSearch] = useState("");

  if (userId === undefined || (userId && !stories && !storiesError)) {
    return (
      <Shelf title="Mis cuentos" icon="book-open">
        <Loading />
      </Shelf>
    );
  }

  const term = search.trim().toLowerCase();
  const list = (stories || []).filter(
    (s) => !term || `${s.title || ""} ${s.child_name}`.toLowerCase().includes(term)
  );
  const empty = userId ? !storiesError && !stories?.length : !guests.length;
  const nearLimit = userId && usage && !isPremium && usage.libraryCount >= usage.libraryLimit - 2;

  return (
    <Shelf title="Mis cuentos" icon="book-open">
      {userId && storiesError && <LoadError />}
      {userId && <ImportNote />}
      {nearLimit && (
        <div className="note">
          <p>Tu biblioteca tiene {usage.libraryCount} de {usage.libraryLimit} cuentos.</p>
          <LinkBtn href="/precios">Ver planes</LinkBtn>
        </div>
      )}
      {(stories?.length || 0) > 8 && (
        <div className="search">
          <input
            type="search"
            placeholder="Buscar un cuento"
            aria-label="Buscar un cuento"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}
      <BookGrid>
        {userId
          ? list.map((story) => <StoryTile key={story.id} story={story} />)
          : guests.map((book) => <BookTile key={book.id} book={book} />)}
      </BookGrid>
      {!!term && !list.length && <p>No encontramos cuentos con ese nombre.</p>}
      {empty && (
        <>
          <p>Los cuentos que inventes aparecerán aquí{userId ? "." : ", en este navegador."}</p>
          <LinkBtn look="cta" href="/" className="inline">Explorar cuentos</LinkBtn>
        </>
      )}
      {!userId && guests.length > 0 && (
        <div className="note">
          <p>Estos cuentos están solo en este navegador. Con una cuenta gratis los llevas a todos tus equipos.</p>
          <LinkBtn href="/register">Crear cuenta</LinkBtn>
        </div>
      )}
    </Shelf>
  );
}

export function Favorites() {
  const { userId, prefs, stories, storiesError } = useSofia();
  const local = useLocalBooks();

  if (userId === undefined || (userId && !stories && !storiesError)) {
    return (
      <Shelf title="Favoritos" icon="heart">
        <Loading />
      </Shelf>
    );
  }

  const own = (stories || []).filter((s) => s.status === "ready" && prefs.favorites.includes(s.id));
  const books = local.filter((b) => prefs.favorites.includes(b.id) && (b.kind === "tale" || !userId));

  return (
    <Shelf title="Favoritos" icon="heart">
      {userId && storiesError && <LoadError />}
      <BookGrid>
        {own.map((story) => (
          <StoryTile key={story.id} story={story} />
        ))}
        {books.map((book) => (
          <BookTile key={book.id} book={book} />
        ))}
      </BookGrid>
      {!own.length && !books.length && (
        <>
          <p>Toca el corazón de un cuento para encontrarlo aquí.</p>
          <LinkBtn look="cta" href="/" className="inline">Explorar cuentos</LinkBtn>
        </>
      )}
    </Shelf>
  );
}
