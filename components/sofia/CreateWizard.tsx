"use client";

import { useEffect, useState } from "react";
import { GIFTS, HEROES, STORY_LENGTHS, WORLDS, DEFAULT_SPELL, type StoryLength } from "@/lib/catalog";
import { AGE_GROUPS, ART_STYLES, COLOR_PALETTES, TONES } from "@/lib/constants";
import { useSofia, type Draft, type FamilyOptions } from "./SofiaProvider";
import DialogHead from "./DialogHead";
import { Btn, Picks } from "./ui";
import { readLocal, writeLocal } from "./usePreferences";

const FAMILY: FamilyOptions = {
  age: "3-5",
  tone: "divertido",
  idea: "",
  artStyle: "sofia",
  colorPalette: "",
  pet: "",
  color: "",
  author: "",
  dedication: "",
};

type Step = "hero" | "world" | "gift" | "details";

/** Personaje → mundo → objeto mágico → crear. Si se entra por un mundo, no se vuelve a preguntar. */
export default function CreateWizard({ world: preset, saved }: { world?: number; saved?: Draft }) {
  const { create, chime, dialogRef, userId, isPremium, setView } = useSofia();
  const [step, setStep] = useState<Step>(saved ? "details" : "hero");
  const [hero, setHero] = useState<number | undefined>(saved?.heroId);
  const [world, setWorld] = useState<number | undefined>(saved?.worldId ?? preset);
  const [gift, setGift] = useState<number | undefined>(saved?.giftId);
  const [nickname, setNickname] = useState(saved?.nickname ?? "");
  const [spell, setSpell] = useState(saved?.spell ?? "");
  const [length, setLength] = useState<StoryLength>(saved?.length ?? "normal");
  const [family, setFamily] = useState<FamilyOptions>(saved?.family ?? FAMILY);

  useEffect(() => {
    // Edad, tono y estilo casi siempre se repiten; la idea y la dedicatoria, no
    if (!saved?.family && userId) {
      setFamily((f) => ({ ...f, ...readLocal<Partial<FamilyOptions>>(`sofia:familia:${userId}`, {}) }));
    }
  }, [saved, userId]);

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [step, dialogRef]);

  const go = (next: Step) => {
    chime();
    setStep(next);
  };

  if (step === "hero") {
    return (
      <>
        <DialogHead title="¿Quién protagoniza tu cuento?" />
        <Picks
          items={HEROES}
          art="face"
          selected={hero}
          onPick={(i) => {
            setHero(i);
            go(preset != null ? "gift" : "world");
          }}
        />
      </>
    );
  }

  if (step === "world") {
    return (
      <>
        <DialogHead title="¿A dónde vamos?" onBack={() => setStep("hero")} />
        <Picks
          items={WORLDS}
          art="world"
          selected={world}
          onPick={(i) => {
            setWorld(i);
            go("gift");
          }}
        />
      </>
    );
  }

  if (step === "gift" || hero == null || world == null || gift == null) {
    return (
      <>
        <DialogHead title="Elige un objeto mágico" onBack={() => setStep(preset != null ? "hero" : "world")} />
        <Picks
          items={GIFTS}
          art="gift"
          selected={gift}
          onPick={(i) => {
            setGift(i);
            setStep("details");
          }}
        />
      </>
    );
  }

  const lengths = STORY_LENGTHS.filter((l) => !l.premium || isPremium);
  const submit = () => {
    if (userId) {
      const { age, tone, artStyle, colorPalette, author } = family;
      writeLocal(`sofia:familia:${userId}`, { age, tone, artStyle, colorPalette, author });
    }
    void create({
      heroId: hero,
      worldId: world,
      giftId: gift,
      nickname: nickname.trim(),
      spell: spell.trim(),
      length,
      family: userId ? family : undefined,
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <DialogHead title={`${HEROES[hero]} · ${WORLDS[world]}`} onBack={() => setStep("gift")} />
      <p>{GIFTS[gift]}</p>
      <label>
        Apodo del personaje (opcional)
        <input
          maxLength={20}
          placeholder={HEROES[hero]}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      <label>
        Palabras mágicas (opcional)
        <input
          maxLength={48}
          placeholder={DEFAULT_SPELL}
          value={spell}
          onChange={(e) => setSpell(e.target.value)}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      <footer>
        {lengths.map((l) => (
          <Btn key={l.value} aria-pressed={length === l.value} onClick={() => setLength(l.value)}>
            {length === l.value ? "✓ " : ""}
            {l.pages} páginas
          </Btn>
        ))}
      </footer>
      <footer>
        <Btn look="cta" icon="wand-sparkles" type="submit">
          Crear mi cuento
        </Btn>
      </footer>
      {userId && (
        <FamilyFields
          value={family}
          onChange={(patch) => setFamily((f) => ({ ...f, ...patch }))}
          isPremium={isPremium}
          onPremium={() => setView({ type: "gate", gate: { allowed: false, reason: "premium_style", paywallType: "upgrade" } })}
        />
      )}
    </form>
  );
}

function FamilyFields({
  value,
  onChange,
  isPremium,
  onPremium,
}: {
  value: FamilyOptions;
  onChange: (patch: Partial<FamilyOptions>) => void;
  isPremium: boolean;
  onPremium: () => void;
}) {
  const text = (key: keyof FamilyOptions, maxLength: number, placeholder: string) => ({
    value: value[key],
    maxLength,
    placeholder,
    autoComplete: "off",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ [key]: e.target.value }),
  });

  return (
    <details className="family">
      <summary>Opciones para familias</summary>
      <div className="fields">
        <label className="wide">
          ¿De qué trata el cuento?
          <input {...text("idea", 100, "Ej.: perder el miedo a la oscuridad")} />
        </label>
        <label>
          Edad
          <select value={value.age} onChange={(e) => onChange({ age: e.target.value })}>
            {AGE_GROUPS.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </label>
        <label>
          Tono
          <select value={value.tone} onChange={(e) => onChange({ tone: e.target.value })}>
            {TONES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <label>
          Ilustraciones
          <select
            value={value.artStyle}
            onChange={(e) => {
              const style = ART_STYLES.find((s) => s.value === e.target.value);
              if (style?.premium && !isPremium) onPremium();
              else onChange({ artStyle: e.target.value });
            }}
          >
            {ART_STYLES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
                {s.premium && !isPremium ? " (Premium)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Colores
          <select value={value.colorPalette} onChange={(e) => onChange({ colorPalette: e.target.value })}>
            <option value="">Los de cada mundo</option>
            {COLOR_PALETTES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </label>
        <label>
          Mascota
          <input {...text("pet", 30, "Ej.: un gato gris")} />
        </label>
        <label>
          Color favorito
          <input {...text("color", 30, "Ej.: verde")} />
        </label>
        <label>
          Autor o autora
          <input {...text("author", 50, "Ej.: la abuela")} />
        </label>
        <label>
          Dedicatoria
          <input {...text("dedication", 100, "Ej.: para que sueñes bonito")} />
        </label>
      </div>
    </details>
  );
}
