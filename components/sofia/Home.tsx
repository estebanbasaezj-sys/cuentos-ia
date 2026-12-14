"use client";

import { useState } from "react";
import { WORLDS } from "@/lib/catalog";
import { taleBooks } from "@/lib/books";
import { useSofia } from "./SofiaProvider";
import { BookGrid, BookTile } from "./Shelf";
import { Btn, Icon, Planet, Tile } from "./ui";

export default function Home() {
  const { start, surprise } = useSofia();
  const [all, setAll] = useState(false);

  return (
    <>
      <div className="hero">
        <div className="w">
          <h1>
            <span>
              ¿Qué cuento
              <svg viewBox="0 0 50 50" aria-hidden="true">
                <path stroke="#ffb71a" strokeWidth="7" strokeLinecap="round" d="M9 20L14 5M21 29L38 15M27 40L44 38" />
              </svg>
            </span>
            <br />
            <b>creamos hoy?</b>
          </h1>
          <p>
            Elige un personaje, un mundo y…
            <br />
            ¡dale vida a tu historia!
          </p>
          <div className="actions">
            <Btn look="cta" icon="wand-sparkles" iconSize={27} onClick={() => start()}>
              Crear un cuento
            </Btn>
            <Btn look="white" icon="dice-5" iconSize={29} onClick={surprise}>
              Sorpréndeme
            </Btn>
          </div>
        </div>
        <svg className="wave" preserveAspectRatio="none" viewBox="0 0 1440 50" aria-hidden="true">
          <path fill="#fcfbff" d="M0 20Q190 60 430 26T920 22T1440 12V50H0Z" />
        </svg>
      </div>

      <section className="w">
        <div className="row">
          <h2>
            <Planet />
            Elige un mundo
          </h2>
          <Btn
            look="more"
            icon={all ? "chevron-up" : "grid-2x2"}
            iconSize={20}
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? "Ver menos" : "Ver todos"}
          </Btn>
        </div>
        <div className={`grid ${all ? "" : "strip"}`}>
          {WORLDS.slice(0, all ? WORLDS.length : 5).map((world, i) => (
            <Tile key={world} label={world} src={`/art/world${i}.webp`} onClick={() => start(i)} eager />
          ))}
        </div>
      </section>

      <section className="w">
        <div className="row">
          <h2>
            <Icon name="book-open" size={36} />
            Cuentos para ti
          </h2>
        </div>
        <BookGrid>
          {taleBooks.map((book) => (
            <BookTile key={book.id} book={book} />
          ))}
        </BookGrid>
      </section>
    </>
  );
}
