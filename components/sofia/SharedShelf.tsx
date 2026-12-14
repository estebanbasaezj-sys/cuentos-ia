"use client";

import type { Book } from "@/lib/books";
import { useSofia } from "./SofiaProvider";
import { BookGrid } from "./Shelf";
import { Btn, Icon, LinkBtn, Tile } from "./ui";

/** Lo que queda detrás del lector cuando alguien abre un enlace compartido. */
export function SharedShelf({ book }: { book: Book }) {
  const { openBook, start } = useSofia();
  return (
    <section className="w">
      <div className="row">
        <h2>
          <Icon name="book-heart" size={36} />
          Un cuento para ti
        </h2>
        <Btn onClick={() => start()}>+ Crear</Btn>
      </div>
      <BookGrid>
        <article>
          <Tile label={book.title} src={book.pics[0] || book.fallback} onClick={() => openBook(book)} />
        </article>
      </BookGrid>
      <div className="note">
        <p>¿Te gustó? Elige un personaje y un mundo para inventar el tuyo.</p>
        <LinkBtn href="/">Conocer Sofia</LinkBtn>
      </div>
    </section>
  );
}
