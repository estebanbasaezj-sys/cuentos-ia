"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSofia } from "./SofiaProvider";
import { Icon, LinkBtn, LogoMark, RoundBtn } from "./ui";

const TABS = [
  { href: "/", icon: "house", label: "Inicio" },
  { href: "/biblioteca", icon: "book-open", label: "Mis cuentos" },
  { href: "/favoritos", icon: "heart", label: "Favoritos" },
];

function isActive(href: string, pathname: string) {
  if (href === "/") return pathname === "/" || pathname === "/crear";
  if (href === "/biblioteca") return /^\/(biblioteca|cuento|generando)(\/|$)/.test(pathname);
  return pathname === href;
}

export default function Header() {
  const { prefs, updatePrefs, chime, setView } = useSofia();
  const pathname = usePathname();

  return (
    <header className="w">
      <Link href="/" className="b logo" aria-label="Sofia, ir al inicio">
        <LogoMark />
        Sofia
      </Link>
      <nav aria-label="Principal">
        {TABS.map((tab) => {
          const active = isActive(tab.href, pathname);
          return (
            <LinkBtn key={tab.href} href={tab.href} icon={tab.icon} look={active ? "on" : ""}>
              {tab.label}
            </LinkBtn>
          );
        })}
      </nav>
      <aside>
        <RoundBtn
          icon={prefs.mute ? "volume-x" : "volume-2"}
          label={prefs.mute ? "Activar efectos" : "Silenciar efectos"}
          onClick={() => {
            const wasMuted = prefs.mute;
            updatePrefs({ mute: !wasMuted });
            if (wasMuted) setTimeout(chime);
          }}
        />
        <button type="button" aria-label="Mi perfil" onClick={() => setView({ type: "profile" })}>
          <img alt="" className="av" src={`/art/face${prefs.avatar}.webp`} />
          <Icon name="chevron-down" size={18} />
        </button>
      </aside>
    </header>
  );
}
