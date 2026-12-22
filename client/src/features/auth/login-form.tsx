"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );
  const [visible, setVisible] = useState(false);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <Field
        label="Username"
        name="username"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Your customer ID, for example C001"
        defaultValue={state.username}
        required
        autoFocus
        disabled={pending}
        aria-invalid={state.error ? true : undefined}
      />
      <Field
        label="Password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        placeholder="Your password"
        required
        disabled={pending}
        aria-invalid={state.error ? true : undefined}
        trailing={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
          >
            {visible ? (
              <EyeOffIcon className="text-lg" />
            ) : (
              <EyeIcon className="text-lg" />
            )}
          </Button>
        }
      />

      <div aria-live="polite">
        {state.error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger/8 px-4 py-3 text-sm text-danger"
          >
            {state.error}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
