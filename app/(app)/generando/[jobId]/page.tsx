import type { Metadata } from "next";
import { Library } from "@/components/sofia/Shelf";
import RouteOpener from "@/components/sofia/RouteOpener";

export const metadata: Metadata = { title: "Creando tu cuento" };

export default function GenerandoPage({ params }: { params: { jobId: string } }) {
  return (
    <>
      <Library />
      <RouteOpener job={params.jobId} />
    </>
  );
}
