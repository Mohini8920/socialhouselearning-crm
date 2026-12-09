"use client";

import { useActionState, useState } from "react";
import { convertLead, type CrmActionState } from "./actions";

const initialState: CrmActionState = {};

export function LeadConversionControl({
  leadId,
  converted,
}: {
  leadId: string;
  converted: boolean;
}) {
  const action = convertLead.bind(null, leadId);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [createDeal, setCreateDeal] = useState(false);

  if (converted) {
    return (
      <span className="text-xs font-medium text-emerald-700">Converted</span>
    );
  }

  return (
    <details className="relative text-left">
      <summary className="cursor-pointer rounded-md border border-[#e4e6ec] px-2.5 py-1.5 text-xs font-medium text-[#555b68] transition hover:bg-[#f7f8fa] [&::-webkit-details-marker]:hidden">
        Convert
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-[min(360px,calc(100vw-2.5rem))] rounded-xl border border-[#e8eaf0] bg-white p-4 text-left shadow-xl">
        <h2 className="text-sm font-semibold text-[#30333e]">Convert lead</h2>
        <p className="mt-1 text-xs leading-5 text-[#777d8a]">
          Creates a contact and links the lead to an existing or newly created
          company when one is set.
        </p>
        <form
          action={formAction}
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            if (!window.confirm("Convert this lead? This operation cannot be undone.")) {
              event.preventDefault();
            }
          }}
        >
          <label className="flex items-start gap-2 text-xs text-[#555b68]">
            <input
              checked={createDeal}
              className="mt-0.5 accent-[#4845d2]"
              name="create_deal"
              onChange={(event) => setCreateDeal(event.target.checked)}
              type="checkbox"
            />
            Create an open deal for this contact
          </label>
          {createDeal && (
            <label className="block text-xs font-medium text-[#555b68]">
              Deal value
              <input
                className="mt-1.5 h-9 w-full rounded-lg border border-[#e4e6ec] px-3 text-sm outline-none focus:border-[#7774e5]"
                min="0"
                name="deal_value"
                required
                step="0.01"
                type="number"
              />
            </label>
          )}
          {state.error && (
            <p aria-live="polite" className="text-xs text-red-700" role="alert">
              {state.error}
            </p>
          )}
          {state.success && (
            <p
              aria-live="polite"
              className="text-xs text-emerald-700"
              role="status"
            >
              {state.success}
            </p>
          )}
          <button
            className="h-9 rounded-lg bg-[#4845d2] px-3 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
            disabled={pending}
            type="submit"
          >
            {pending ? "Converting..." : "Confirm conversion"}
          </button>
        </form>
      </div>
    </details>
  );
}
