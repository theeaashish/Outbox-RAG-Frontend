import type { ReactNode } from "react";
import { Footer, Header } from "@/components/layout";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0a0a0a]">
      <Header overlay />
      <div className="flex-1 flex flex-col">{children}</div>
      <Footer />
    </div>
  );
}
