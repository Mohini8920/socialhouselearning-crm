"use client";

import { useActionState } from "react";
import {
  saveOrganizationSettings,
  type SettingsActionState,
} from "./actions";

const initialState: SettingsActionState = {};

export function OrganizationSettingsForm({ currency }: { currency: string }) {
  const [state, action, pending] = useActionState(
    saveOrganizationSettings,
    initialState,
  );

  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-[#555b68]">
        Reporting currency
        <select
          className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm outline-none focus:border-[#7774e5]"
          defaultValue={currency}
          name="currency_code"
        >
          <option value="">Not configured</option>
          <option value="USD">USD — US Dollar</option>
          <option value="EUR">EUR — Euro</option>
          <option value="GBP">GBP — Pound Sterling</option>
          <option value="INR">INR — Indian Rupee</option>
          <option value="CAD">CAD — Canadian Dollar</option>
          <option value="AUD">AUD — Australian Dollar</option>
          <option value="SGD">SGD — Singapore Dollar</option>
        </select>
      </label>
      {state.error && (
        <p aria-live="polite" className="text-xs text-red-700" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p aria-live="polite" className="text-xs text-emerald-700" role="status">
          {state.success}
        </p>
      )}
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Save reporting currency"}
      </button>
    </form>
  );
}
