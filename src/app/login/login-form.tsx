"use client";

import { useActionState } from "react";
import { signInWithGoogle, type LoginState } from "./actions";

const initialState: LoginState = {};

export function LoginForm({ showGoogleError = false }: { showGoogleError?: boolean }) {
  const [state, action, pending] = useActionState(signInWithGoogle, initialState);

  return (
    <form action={action} className="mt-8 space-y-5">
      {(showGoogleError || state.error) && (
        <p
          aria-live="polite"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
          role="alert"
        >
          {state.error ??
            "Google sign-in could not be completed. Please try again."}
        </p>
      )}
      <button
        className="flex h-11 w-full items-center justify-center rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Redirecting to Google..." : "Continue with Google"}
      </button>
    </form>
  );
}
