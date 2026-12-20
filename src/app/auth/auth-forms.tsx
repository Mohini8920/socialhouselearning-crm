"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import {
  changePassword,
  inviteCrmMember,
  setInvitedPassword,
  signIn,
  type AuthActionState,
} from "./actions";

const initialState: AuthActionState = {};
const inputClass =
  "h-11 w-full rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#30333e] outline-none transition focus:border-[#7774e5] focus:ring-4 focus:ring-[#4845d2]/10";
const spacedInputClass = `mt-1.5 ${inputClass}`;

function ActionMessage({ state }: { state: AuthActionState }) {
  if (state.error) {
    return (
      <p aria-live="polite" className="text-sm text-red-700" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p aria-live="polite" className="text-sm text-emerald-700" role="status">
        {state.success}
      </p>
    );
  }
  return null;
}

// The login surface intentionally offers email/password only, with no public signup or OAuth.
export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="space-y-5">
      <label className="block text-sm font-medium text-[#555b68]">
        Email address
        <input
          autoComplete="username"
          className={spacedInputClass}
          name="email"
          required
          type="email"
        />
      </label>
      <label className="block text-sm font-medium text-[#555b68]">
        Password
        <span className="relative mt-1.5 block">
          <input
            autoComplete="current-password"
            className={`${inputClass} pr-11`}
            id="login-password"
            name="password"
            required
            type={showPassword ? "text" : "password"}
          />
          <button
            aria-controls="login-password"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[#707784] transition hover:text-[#0f766e] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0f766e]"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        </span>
      </label>
      <ActionMessage state={state} />
      <button
        className="h-11 w-full rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

// Collect the first password after an invited user verifies their email link.
export function SetInvitedPasswordForm() {
  const [state, action, pending] = useActionState(
    setInvitedPassword,
    initialState,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  return (
    <form action={action} className="space-y-5">
      <label className="block text-sm font-medium text-[#555b68]">
        New password
        <span className="relative mt-1.5 block">
          <input
            autoComplete="new-password"
            className={`${inputClass} pr-11`}
            id="invite-new-password"
            minLength={8}
            name="password"
            required
            type={showPassword ? "text" : "password"}
          />
          <button
            aria-controls="invite-new-password"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[#707784] transition hover:text-[#0f766e] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0f766e]"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        </span>
        <span className="mt-1.5 block text-[11px] font-normal text-[#858a97]">
          Use at least 8 characters.
        </span>
      </label>
      <label className="block text-sm font-medium text-[#555b68]">
        Confirm new password
        <span className="relative mt-1.5 block">
          <input
            autoComplete="new-password"
            className={`${inputClass} pr-11`}
            id="invite-confirm-password"
            minLength={8}
            name="confirm_password"
            required
            type={showConfirmation ? "text" : "password"}
          />
          <button
            aria-controls="invite-confirm-password"
            aria-label={showConfirmation ? "Hide password" : "Show password"}
            aria-pressed={showConfirmation}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[#707784] transition hover:text-[#0f766e] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0f766e]"
            onClick={() => setShowConfirmation((visible) => !visible)}
            type="button"
          >
            {showConfirmation ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        </span>
      </label>
      <ActionMessage state={state} />
      <button
        className="h-11 w-full rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving password..." : "Set password"}
      </button>
    </form>
  );
}

// Collect the current password as a re-authentication check before password changes.
export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initialState);

  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-[#555b68]">
        Current password
        <input
          autoComplete="current-password"
          className={spacedInputClass}
          name="current_password"
          required
          type="password"
        />
      </label>
      <label className="block text-xs font-medium text-[#555b68]">
        New password
        <input
          autoComplete="new-password"
          className={spacedInputClass}
          minLength={8}
          name="password"
          required
          type="password"
        />
      </label>
      <label className="block text-xs font-medium text-[#555b68]">
        Confirm new password
        <input
          autoComplete="new-password"
          className={spacedInputClass}
          minLength={8}
          name="confirm_password"
          required
          type="password"
        />
      </label>
      <ActionMessage state={state} />
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Updating..." : "Change password"}
      </button>
    </form>
  );
}

// The server action enforces admin authorization even if this form is submitted directly.
export function InviteMemberForm() {
  const [state, action, pending] = useActionState(inviteCrmMember, initialState);

  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-[#555b68]">
        Email address
        <input
          autoComplete="email"
          className={spacedInputClass}
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </label>
      <ActionMessage state={state} />
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Sending invitation..." : "Invite member"}
      </button>
    </form>
  );
}
