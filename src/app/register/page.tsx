import type { Metadata } from "next";
import { Suspense } from "react";

import { Logo } from "@/components/Logo";
import { AuthForm } from "@/features/auth/AuthForm";
import {
  buildCallbackUrl,
  buildLoginHref,
  parseIntent,
  sanitizeNext,
} from "@/features/auth/intent";

export const metadata: Metadata = {
  title: "Crear cuenta · Diagro DB",
};

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function RegisterPage({ searchParams }: PageProps) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div className="bg-grid-dots pointer-events-none absolute inset-0 opacity-60" />

      <Suspense
        fallback={
          <div className="h-80 w-full max-w-sm animate-pulse rounded-2xl border border-line bg-surface" />
        }
      >
        <RegisterCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function RegisterCard({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNext(params.next);
  const intent = parseIntent(params.intent);

  return (
    <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 shadow-2xl shadow-black/40">
      <div className="mb-6 flex justify-center">
        <Logo />
      </div>

      <AuthForm
        mode="register"
        callbackURL={buildCallbackUrl(nextPath, intent)}
        swapHref={buildLoginHref(nextPath, intent)}
      />
    </div>
  );
}
