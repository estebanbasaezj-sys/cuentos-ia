"use client";

import { useEffect, useRef } from "react";
import type { Book } from "@/lib/books";
import { takeDraft, useSofia } from "./SofiaProvider";

/** Direcciones que abren una ventana sobre la página: /crear, /cuento/… , /generando/… y /compartido/… */
export default function RouteOpener({ create, story, job, book }: { create?: boolean; story?: string; job?: string; book?: Book }) {
  const { userId, start, openStory, followStory, openBook } = useSofia();
  const done = useRef(false);

  useEffect(() => {
    if (userId === undefined || done.current) return;
    done.current = true;
    if (create) start(undefined, takeDraft());
    if (story) void openStory(story);
    if (job) followStory(job);
    if (book) openBook(book);
  }, [userId, create, story, job, book, start, openStory, followStory, openBook]);

  return null;
}
