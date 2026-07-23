import { redirect } from "next/navigation";

/**
 * Placeholder root. Swap this for the marketing landing page — the app shell
 * lives under the `(app)` route group and starts at `/dashboard`.
 */
export default function Home() {
  redirect("/dashboard");
}
