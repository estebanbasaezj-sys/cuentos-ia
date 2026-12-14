import type { Metadata } from "next";
import Home from "@/components/sofia/Home";
import RouteOpener from "@/components/sofia/RouteOpener";

export const metadata: Metadata = { title: "Crear un cuento" };

export default function CrearPage() {
  return (
    <>
      <Home />
      <RouteOpener create />
    </>
  );
}
