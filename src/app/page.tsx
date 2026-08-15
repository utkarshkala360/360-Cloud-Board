import { redirect } from "next/navigation";

// The real entry point is /dashboard, which has its own getCurrentMember()
// gate and redirects to /login when unauthenticated — this route needs no
// separate auth check of its own.
export default function HomePage() {
  redirect("/dashboard");
}
