import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/login-form";
import { LoginHero } from "@/features/auth/login-hero";
import { Brand } from "@/components/layout/brand";

export const metadata: Metadata = { title: "Sign in · Refund Desk" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <LoginHero />

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[26rem] animate-rise">
          <Brand className="mb-10 lg:hidden" />

          <div className="mb-8 space-y-2">
            <h1 className="text-[1.75rem] font-semibold tracking-tight text-balance">
              Welcome back
            </h1>
            <p className="text-[0.9375rem] text-pretty text-subtle">
              Sign in to your account to continue.
            </p>
          </div>

          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>

          <LoginForm />

          <p className="mt-8 text-center text-[0.8125rem] text-faint">
            Trouble signing in? Ask your administrator to reset your password.
          </p>
        </div>
      </main>
    </div>
  );
}

async function Notice({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { e } = await searchParams;
  if (e !== "unavailable") return null;
  return (
    <p
      role="status"
      className="mb-5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning"
    >
      The service isn&apos;t answering right now. Please try again in a moment.
    </p>
  );
}
