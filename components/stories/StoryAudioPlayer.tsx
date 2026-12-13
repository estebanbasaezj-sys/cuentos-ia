"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward } from "lucide-react";

const SPEEDS = [0.75, 1.0, 1.25];

interface StoryAudioPlayerProps {
  audioUrl: string | null;
  currentPage: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  onPlay?: () => void;
}

export default function StoryAudioPlayer({
  audioUrl,
  currentPage,
  totalPages,
  onPageChange,
  onPlay,
}: StoryAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Intencion del usuario: mientras sea true, cada pagina nueva sigue sonando sola
  const wantsPlayRef = useRef(false);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    audio.play().catch((err: Error) => {
      // AbortError: se cambio de pagina antes de empezar, no es un fallo
      if (err.name === "AbortError") return;
      wantsPlayRef.current = false;
      setError(
        err.name === "NotAllowedError"
          ? "Toca reproducir para escuchar"
          : "No se pudo reproducir el audio. Revisa tu conexion."
      );
    });
  }, []);

  // Cargar el audio de la pagina actual
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setProgress(0);
    setError(null);

    if (!audioUrl) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    audio.src = audioUrl;
    if (wantsPlayRef.current) play();
  }, [audioUrl, play]);

  // Cambiar src reinicia la velocidad: hay que volver a aplicarla con cada audio
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
  }, [speed]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (isPlaying) {
      wantsPlayRef.current = false;
      audio.pause();
    } else {
      wantsPlayRef.current = true;
      onPlay?.();
      play();
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !muted;
      setMuted(!muted);
    }
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    setProgress((audio.currentTime / audio.duration) * 100);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = pct * audio.duration;
  };

  const handleEnded = () => {
    setIsPlaying(false);
    if (currentPage < totalPages - 1) {
      onPageChange?.(currentPage + 1);
    } else {
      wantsPlayRef.current = false;
    }
  };

  const goToPrev = () => {
    if (currentPage > 0) onPageChange?.(currentPage - 1);
  };

  const goToNext = () => {
    if (currentPage < totalPages - 1) onPageChange?.(currentPage + 1);
  };

  const cycleSpeed = () => {
    setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
  };

  return (
    <div className="fixed left-0 right-0 z-[51] bg-white/95 backdrop-blur-md border-t border-brand-100 shadow-[0_-2px_10px_rgba(0,0,0,0.08)] bottom-14 md:bottom-0 md:pb-2">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onError={() => { if (audioUrl) setError("No se pudo cargar el audio de esta pagina."); }}
      />

      <div className="max-w-4xl mx-auto px-3 pt-2.5 sm:px-4">
        {(error || !audioUrl) && (
          <p role="status" className="text-xs text-center text-red-600 mb-1.5">
            {error || "Esta pagina todavia no tiene narracion."}
          </p>
        )}
        {/* Progress bar */}
        <div
          className="h-1.5 bg-brand-100 rounded-full cursor-pointer relative mb-2"
          onClick={handleSeek}
        >
          <div
            className="h-full bg-gradient-to-r from-brand-400 to-brand-600 rounded-full transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Prev page */}
          <button
            onClick={goToPrev}
            aria-label="Pagina anterior"
            disabled={currentPage <= 0}
            className="p-1.5 rounded-lg text-brand-500 hover:bg-brand-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          {/* Play/Pause */}
          <button
            onClick={togglePlay}
            aria-label={isPlaying ? "Pausar" : "Reproducir"}
            disabled={!audioUrl}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700 transition-colors flex-shrink-0 disabled:opacity-40 disabled:pointer-events-none shadow-md"
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>

          {/* Next page */}
          <button
            onClick={goToNext}
            aria-label="Pagina siguiente"
            disabled={currentPage >= totalPages - 1}
            className="p-1.5 rounded-lg text-brand-500 hover:bg-brand-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {/* Page indicator */}
          <span className="text-xs font-heading font-bold text-brand-700 min-w-[4rem] text-center">
            Pag {currentPage + 1} / {totalPages}
          </span>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Speed */}
          <button
            onClick={cycleSpeed}
            aria-label="Velocidad"
            className="text-xs font-heading font-bold text-brand-500 hover:text-brand-700 min-w-[2.5rem] text-center"
          >
            {speed}x
          </button>

          {/* Mute */}
          <button onClick={toggleMute} aria-label={muted ? "Activar sonido" : "Silenciar"} className="p-1.5 text-brand-500 hover:text-brand-700">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
