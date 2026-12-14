import type { Metadata } from "next";
import { Library } from "@/components/sofia/Shelf";

export const metadata: Metadata = { title: "Mis cuentos" };

export default function BibliotecaPage() {
  return <Library />;
}
