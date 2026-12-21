import type { Metadata } from "next";
import { RegisterView } from "./register-view";

export const metadata: Metadata = {
  title: "Create account | Outbox",
  description:
    "Create your Outbox account to upload PDFs into isolated projects and verify every answer.",
};

export default function RegisterPage() {
  return <RegisterView />;
}
