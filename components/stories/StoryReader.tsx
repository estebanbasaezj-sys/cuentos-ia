"use client";

import { memo, useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { ReaderPage } from "@/types";
import StoryAudioPlayer from "@/components/stories/StoryAudioPlayer";

// react-pageflip usa window: solo se carga en el navegador
const StoryBook = memo(
  dynamic(() => import("@/components/stories/StoryBook"), {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-brand-400" />
      </div>
    ),
  })
);

interface StoryReaderProps {
  title: string;
  childName: string;
  authorName?: string;
  dedication?: string;
  pages: ReaderPage[];
}

/** Libro + reproductor: mantiene sincronizadas la página visible y la que se narra. */
export default function StoryReader({ title, childName, authorName, dedication, pages }: StoryReaderProps) {
  const [currentPage, setCurrentPage] = useState(0);
  const [goToPage, setGoToPage] = useState<{ page: number; id: number } | null>(null);
  const flipId = useRef(0);
  const visiblePages = useRef<number[]>([]); // vacío en la portada

  const hasNarration = pages.some((p) => p.audio_url);
  const lastPage = pages.length - 1;

  const showPage = useCallback((page: number) => {
    if (!visiblePages.current.includes(page)) {
      setGoToPage({ page, id: ++flipId.current });
    }
  }, []);

  // El reproductor pide otra página
  const handleAudioPageChange = useCallback((page: number) => {
    setCurrentPage(page);
    showPage(page);
  }, [showPage]);

  // El lector pasó la hoja. Con el libro abierto se ven dos páginas a la vez:
  // si la que se está narrando sigue a la vista, la narración no se interrumpe.
  const handleVisiblePages = useCallback((visible: number[], atEnd: boolean) => {
    visiblePages.current = visible;
    setCurrentPage((current) => {
      if (visible.includes(current)) return current;
      if (visible.length) return visible[0];
      return atEnd ? lastPage : 0;
    });
  }, [lastPage]);

  return (
    <div className={hasNarration ? "pb-20" : ""}>
      <StoryBook
        title={title}
        childName={childName}
        authorName={authorName}
        dedication={dedication}
        pages={pages}
        onVisiblePagesChange={handleVisiblePages}
        goToPage={goToPage}
      />
      {hasNarration && (
        <StoryAudioPlayer
          audioUrl={pages[currentPage]?.audio_url ?? null}
          currentPage={currentPage}
          totalPages={pages.length}
          onPageChange={handleAudioPageChange}
          onPlay={() => showPage(currentPage)}
        />
      )}
    </div>
  );
}
