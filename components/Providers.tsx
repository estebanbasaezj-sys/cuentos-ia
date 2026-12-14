"use client";

import { SessionProvider } from "next-auth/react";
import { SofiaProvider } from "@/components/sofia/SofiaProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SofiaProvider>{children}</SofiaProvider>
    </SessionProvider>
  );
}
