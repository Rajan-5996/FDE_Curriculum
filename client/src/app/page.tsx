import { redirect } from "next/navigation";

// The proxy normally answers "/" itself; this is the fallback.
export default function Home() {
  redirect("/dashboard");
}
