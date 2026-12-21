import type { Metadata } from "next";
import { LoginView } from "./login-view";

export const metadata: Metadata = {
  title: "Sign in | Outbox",
  description:
    "Sign in to Outbox to access your projects, indexed PDFs, and verified citations.",
};

export default function LoginPage() {
  return <LoginView />;
}
