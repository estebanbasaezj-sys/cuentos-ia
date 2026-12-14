"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { StoryWithPages } from "@/types";
import { houseCover } from "@/lib/books";
import { useSofia } from "@/components/sofia/SofiaProvider";
import { Btn, LinkBtn } from "@/components/sofia/ui";

export default function EditarCuentoPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const router = useRouter();
  const { toast, setView, refreshStories } = useSofia();
  const [story, setStory] = useState<StoryWithPages | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [drawing, setDrawing] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/stories/${storyId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(({ story }: { story: StoryWithPages }) => {
        setStory(story);
        setTexts(Object.fromEntries(story.pages.map((p) => [p.id, p.text])));
      })
      .catch(() => setFailed(true));
  }, [storyId]);

  const save = async () => {
    if (!story) return;
    setSaving(true);
    const res = await fetch(`/api/stories/${storyId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pages: story.pages.map((p) => ({ id: p.id, text: texts[p.id].trim() || p.text })) }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) return toast("No se pudieron guardar los cambios. Intenta de nuevo.");
    router.push(`/cuento/${storyId}`);
  };

  const redraw = async (pageId: string) => {
    setDrawing((d) => [...d, pageId]);
    try {
      const res = await fetch(`/api/stories/${storyId}/regenerate-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId }),
      });
      const data = await res.json();
      if (data.gate) setView({ type: "gate", gate: data.gate });
      else if (!res.ok) throw new Error();
      else {
        setStory((s) => s && { ...s, pages: s.pages.map((p) => (p.id === pageId ? { ...p, image_url: data.imageUrl } : p)) });
        void refreshStories();
      }
    } catch {
      toast("No se pudo crear el dibujo. Intenta de nuevo.");
    }
    setDrawing((d) => d.filter((id) => id !== pageId));
  };

  if (failed) {
    return (
      <div className="w page">
        <h1>No encontramos este cuento</h1>
        <p><LinkBtn look="cta" className="inline" href="/biblioteca">Ir a mis cuentos</LinkBtn></p>
      </div>
    );
  }

  const actions = (
    <footer style={{ margin: 0, padding: 0 }}>
      <LinkBtn href={`/cuento/${storyId}`}>Cancelar</LinkBtn>
      <Btn look="cta" onClick={save} disabled={!story || saving}>{saving ? "Guardando…" : "Guardar"}</Btn>
    </footer>
  );

  return (
    <div className="w page" style={{ maxWidth: 900 }}>
      <div className="row" style={{ flexWrap: "wrap", gap: 14 }}>
        <h1>{story?.title || "Editar cuento"}</h1>
        {actions}
      </div>
      {!story && <div className="ghost" style={{ aspectRatio: "auto", height: 260, marginTop: 22 }} />}
      {story?.pages.map((page) => (
        <div key={page.id} className="panel edit">
          <div>
            <img alt="" src={page.image_url || houseCover(story)} />
            <footer>
              <Btn icon="refresh-cw" onClick={() => redraw(page.id)} disabled={drawing.includes(page.id)} className={drawing.includes(page.id) ? "spin" : ""}>
                {drawing.includes(page.id) ? "Dibujando…" : page.image_url ? "Otro dibujo" : "Crear dibujo"}
              </Btn>
            </footer>
          </div>
          <label style={{ margin: 0 }}>
            Página {page.page_number}
            <textarea maxLength={2000} value={texts[page.id] ?? ""} onChange={(e) => setTexts({ ...texts, [page.id]: e.target.value })} />
          </label>
        </div>
      ))}
      {story && <div style={{ marginTop: 24 }}>{actions}</div>}
    </div>
  );
}
