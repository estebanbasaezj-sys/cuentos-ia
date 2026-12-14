"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import type { CreditLedgerEntry, UsageInfo, Wallet } from "@/types";
import { useSofia } from "@/components/sofia/SofiaProvider";
import { Btn, LinkBtn } from "@/components/sofia/ui";

const day = (value: string) => new Date(value).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });

export default function PerfilPage() {
  const { data: session } = useSession();
  const { toast, setView } = useSofia();
  const router = useRouter();
  const [data, setData] = useState<{ usage: UsageInfo; wallet: Wallet; ledger: CreditLedgerEntry[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/wallet")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const usage = data?.usage;
  const isPremium = usage?.planType === "premium";

  return (
    <div className="w page" style={{ maxWidth: 760 }}>
      <div className="row">
        <h1>Mi cuenta</h1>
        <Btn onClick={() => setView({ type: "profile" })}>Cambiar avatar</Btn>
      </div>

      <div className="panel">
        <h2>Datos</h2>
        <dl className="facts">
          <div><dt>Nombre</dt><dd>{session?.user?.name || "—"}</dd></div>
          <div><dt>Correo</dt><dd>{session?.user?.email || "—"}</dd></div>
        </dl>
      </div>

      <div className="panel">
        <h2>{!usage ? "Tu plan" : isPremium ? "Plan Premium" : "Plan gratuito"}</h2>
        {failed && <p role="alert">No pudimos cargar tu plan. Recarga la página.</p>}
        {!usage && !failed && <div className="ghost" style={{ aspectRatio: "auto", height: 90, marginTop: 16 }} />}
        {usage && !isPremium && (
          <dl className="facts">
            <div><dt>Cuentos esta semana</dt><dd>{usage.storiesThisWeek} de {usage.weeklyLimit}</dd></div>
            <div><dt>Disponibles ahora</dt><dd>{usage.freeRemaining}</dd></div>
            <div><dt>Biblioteca</dt><dd>{usage.libraryCount} de {usage.libraryLimit} cuentos</dd></div>
          </dl>
        )}
        {usage && isPremium && (
          <dl className="facts">
            <div><dt>Créditos del mes</dt><dd>{usage.monthlyCreditsRemaining}</dd></div>
            <div><dt>Créditos comprados</dt><dd>{usage.purchasedCreditsBalance}</dd></div>
            {data?.wallet.renewal_date && <div><dt>Renovación</dt><dd>{day(data.wallet.renewal_date)}</dd></div>}
          </dl>
        )}
        {usage && (
          <footer>
            <LinkBtn href={isPremium ? "/precios#topup" : "/precios"}>{isPremium ? "Comprar créditos" : "Ver planes"}</LinkBtn>
          </footer>
        )}
      </div>

      {isPremium && !!data?.ledger.length && (
        <div className="panel">
          <h2>Últimos movimientos</h2>
          <dl className="facts">
            {data.ledger.map((entry) => (
              <div key={entry.id}>
                <dt>{entry.description || entry.source} · {day(entry.created_at)}</dt>
                <dd>{entry.amount > 0 ? "+" : ""}{entry.amount}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="panel">
        <h2>Sesión</h2>
        <footer style={{ justifyContent: "flex-start" }}>
          <Btn
            onClick={async () => {
              await signOut({ redirect: false });
              router.push("/");
            }}
          >
            Cerrar sesión
          </Btn>
          <Btn
            look="danger light"
            onClick={() => toast("Todavía no se puede eliminar la cuenta desde aquí. Puedes borrar cada cuento en «Mis cuentos».")}
          >
            Eliminar mi cuenta
          </Btn>
        </footer>
      </div>
    </div>
  );
}
