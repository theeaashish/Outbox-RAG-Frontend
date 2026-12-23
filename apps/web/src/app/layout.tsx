import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
  variable: "--font-inter",
  axes: ["opsz"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Outbox — Ask your PDFs, verify every answer",
  description:
    "Upload PDFs into isolated project workspaces, index atomically with PostgreSQL and pgvector, and verify every answer to its source passage.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="font-sans antialiased min-h-screen bg-white dark:bg-[#0a0a0a] text-foreground flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
