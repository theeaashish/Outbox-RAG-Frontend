import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/features/auth/api";

export async function proxy(request: NextRequest) {
  const cookieName = process.env.SESSION_COOKIE_NAME || "session";
  const token = request.cookies.get(cookieName)?.value;

  if (!process.env.NEXT_PUBLIC_API_URL || !token || !/^[\w-]+$/.test(token)) {
    return NextResponse.next();
  }

  const user = await getCurrentUser({
    headers: { Cookie: `${cookieName}=${token}` },
    redirect: "error",
    signal: AbortSignal.timeout(2_000),
  }).catch(() => {
    // The auth page can still verify the session from the browser if the API is unreachable here.
    return null;
  });

  if (!user?.id) return NextResponse.next();

  return NextResponse.redirect(new URL("/dashboard", request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: ["/login", "/register"],
};
