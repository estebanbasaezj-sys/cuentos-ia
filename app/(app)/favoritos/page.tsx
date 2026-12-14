import type { Metadata } from "next";
import { Favorites } from "@/components/sofia/Shelf";

export const metadata: Metadata = { title: "Favoritos" };

export default function FavoritosPage() {
  return <Favorites />;
}
