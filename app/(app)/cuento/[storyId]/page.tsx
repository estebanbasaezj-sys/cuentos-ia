import type { Metadata } from "next";
import { Library } from "@/components/sofia/Shelf";
import RouteOpener from "@/components/sofia/RouteOpener";

export const metadata: Metadata = { title: "Leer un cuento" };

export default function CuentoPage({ params }: { params: { storyId: string } }) {
  return (
    <>
      <Library />
      <RouteOpener story={params.storyId} />
    </>
  );
}
