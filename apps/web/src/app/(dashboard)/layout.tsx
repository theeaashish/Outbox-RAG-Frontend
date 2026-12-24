import { Suspense, type ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { getCurrentUser } from "@/features/auth/api";
import { DashboardShell } from "./_components/dashboard-shell";
import { DashboardProjectsProvider } from "./_components/sidebar/sidebar-data-provider";
import { DashboardAuthGuard } from "./dashboard-auth-guard";

// A full document request can verify a same-host API session before hydration.
// API-only cookies and client navigations use the browser verification path.
async function initialSession() {
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api || !URL.canParse(api)) return;
  const request = await headers();
  const host = request.get("host");
  if (
    request.get("sec-fetch-dest") !== "document" ||
    !host ||
    !URL.canParse("https://" + host) ||
    new URL(api).hostname !== new URL("https://" + host).hostname
  )
    return;
  const name = process.env.SESSION_COOKIE_NAME || "session";
  const token = (await cookies()).get(name)?.value;
  if (!token || !/^[\w-]+$/.test(token)) return;
  const user = await getCurrentUser({
    headers: { Cookie: `${name}=${token}` },
    redirect: "error",
    signal: AbortSignal.timeout(2000),
  }).catch(() => null);
  if (user?.id) return { id: user.id, name: user.name, email: user.email };
}

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardAuthGuard initialUser={await initialSession()}>
      <Suspense>
        <DashboardProjectsProvider>
          <DashboardShell>{children}</DashboardShell>
        </DashboardProjectsProvider>
      </Suspense>
    </DashboardAuthGuard>
  );
}
