import { LinkBtn } from "@/components/sofia/ui";

export default function NotFound() {
  return (
    <div className="sky">
      <div className="panel">
        <img alt="" src="/art/face2.webp" />
        <h1>Esta página se fue de aventura</h1>
        <p className="hint">No encontramos lo que buscabas.</p>
        <LinkBtn look="cta" href="/">Volver al inicio</LinkBtn>
      </div>
    </div>
  );
}
