import type { ReactNode } from "react";
import { Footer, Header } from "@/components/layout";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-zinc-950">
      <Header overlay />
      <div className="flex-1 flex flex-col">{children}</div>
      <Footer />
    </div>
  );
}
