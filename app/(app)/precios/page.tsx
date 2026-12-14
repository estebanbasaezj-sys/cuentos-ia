"use client";

import { useSofia } from "@/components/sofia/SofiaProvider";
import { Btn, Icon } from "@/components/sofia/ui";
import { PREMIUM_FEATURES, PREMIUM_LIMITS, SUBSCRIPTION_PLANS, TOPUP_PACKS, estimateStoryCost } from "@/lib/monetization";

const price = (clp: number) => `$${clp.toLocaleString("es-CL")}`;

const FREE = [
  "1 cuento ilustrado por semana",
  "Cuentos de 3 o 5 páginas",
  "3 estilos de ilustración",
  "Narración con voz de IA",
  "Biblioteca de hasta 10 cuentos",
  "PDF con marca de agua",
];

const PREMIUM = [
  `Hasta ${PREMIUM_LIMITS.storiesPerMonth} cuentos al mes, según tus créditos`,
  "Cuentos de 3 a 8 páginas",
  "6 estilos de ilustración, en alta calidad",
  `${PREMIUM_FEATURES.monthlyCredits} créditos mensuales incluidos`,
  "Biblioteca sin límite",
  "PDF sin marca de agua",
];

const FAQ = [
  {
    q: "¿Qué son los créditos?",
    a: `Se usan para crear cuentos en el plan Premium, según su largo. Un cuento de 5 páginas usa ${estimateStoryCost("normal", "high")}.`,
  },
  { q: "¿Puedo cancelar?", a: "Sí, cuando quieras. El plan sigue activo hasta el fin del período pagado." },
  {
    q: "¿Los créditos comprados vencen?",
    a: "No, mientras mantengas el plan Premium. Los créditos mensuales se renuevan cada mes.",
  },
];

const Features = ({ items }: { items: string[] }) => (
  <ul className="list">
    {items.map((item) => (
      <li key={item}>
        <Icon name="check" />
        {item}
      </li>
    ))}
  </ul>
);

export default function PreciosPage() {
  const { isPremium, userId, toast } = useSofia();
  const soon = () => toast("Los pagos todavía no están disponibles. Pronto podrás contratar Premium.");

  return (
    <div className="w page" style={{ maxWidth: 960 }}>
      <h1>Planes para tu familia</h1>
      <div className="cols">
        <div className="panel">
          <h2>Gratuito</h2>
          <p className="price">$0</p>
          <Features items={FREE} />
          {userId && !isPremium && <p className="hint">Es tu plan actual.</p>}
        </div>
        <div className="panel chosen">
          <h2>Premium</h2>
          <p className="price">{price(SUBSCRIPTION_PLANS.monthly.priceCLP)} <small className="hint">al mes</small></p>
          <p className="hint">o {price(SUBSCRIPTION_PLANS.annual.priceCLP)} al año</p>
          <Features items={PREMIUM} />
          {isPremium ? <p className="hint">Es tu plan actual.</p> : <Btn look="cta" onClick={soon}>Quiero Premium</Btn>}
        </div>
      </div>

      <section id="topup">
        <h2>Packs de créditos</h2>
        <p className="hint">Para quienes tienen Premium y quieren crear más cuentos.</p>
        <div className="cols three">
          {TOPUP_PACKS.map((pack) => (
            <div key={pack.id} className="panel">
              <h2>{pack.credits} créditos</h2>
              <p className="price">{price(pack.priceCLP)}</p>
              <footer>
                <Btn disabled={!isPremium} onClick={soon}>{isPremium ? "Comprar" : "Solo Premium"}</Btn>
              </footer>
            </div>
          ))}
        </div>
      </section>

      <div className="panel">
        <h2>Preguntas frecuentes</h2>
        <div style={{ marginTop: 16 }}>
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p className="hint">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
