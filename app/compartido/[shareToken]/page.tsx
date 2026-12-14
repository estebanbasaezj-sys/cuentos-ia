import type { Metadata } from "next";
import db, { initializeDb } from "@/lib/db";
import { isShareValid } from "@/lib/share";
import { storyBook } from "@/lib/books";
import type { ReaderPage, Share, Story } from "@/types";
import RouteOpener from "@/components/sofia/RouteOpener";
import { SharedShelf } from "@/components/sofia/SharedShelf";
import { LinkBtn } from "@/components/sofia/ui";

export const metadata: Metadata = { title: "Un cuento para ti", robots: { index: false } };

export default async function SharedStoryPage({ params }: { params: { shareToken: string } }) {
  await initializeDb();
  const share = await db.get<Share>("SELECT * FROM shares WHERE share_token = ?", params.shareToken);
  const valid = share && isShareValid(share);
  const story = valid
    ? await db.get<Story>("SELECT id, title, theme, traits FROM stories WHERE id = ?", share.story_id)
    : undefined;
  const pages = story
    ? await db.all<ReaderPage>(
        "SELECT id, page_number, text, image_url, audio_url FROM pages WHERE story_id = ? ORDER BY page_number",
        story.id
      )
    : [];

  if (!story || !pages.length) {
    return (
      <div className="sky">
        <div className="panel">
          <img alt="" src="/art/face0.webp" />
          <h1>Este enlace ya no funciona</h1>
          <p className="hint">Venció o la familia lo anuló. ¡Pero puedes inventar tu propio cuento!</p>
          <LinkBtn look="cta" href="/">Crear un cuento</LinkBtn>
        </div>
      </div>
    );
  }

  // Al navegador solo llega lo que se lee: ni el dueño ni las indicaciones para la IA
  const book = storyBook(story, pages, "shared");
  return (
    <>
      <SharedShelf book={book} />
      <RouteOpener book={book} />
    </>
  );
}
