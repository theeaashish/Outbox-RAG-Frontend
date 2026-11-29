import type { User } from "./types";

export function getUserDisplay(user: User | null) {
  const name = user?.name?.trim() || user?.email.split("@")[0] || "Account";
  const [first, second] = name.split(/\s+/);
  const initials =
    first && second ? first.charAt(0) + second.charAt(0) : name.slice(0, 2);

  return { name, email: user?.email ?? "", initials: initials.toUpperCase() };
}
