"use client";

import { useActionState } from "react";
import type { ModuleDefinition } from "@/lib/crm/modules";
import type { CrmActionState } from "./actions";

type Choice = { id: string; label: string };
type ChoiceMap = Record<string, Choice[]>;
type FormAction = (
  state: CrmActionState,
  formData: FormData,
) => Promise<CrmActionState>;

export function RecordForm({
  definition,
  choices,
  action,
  initialValues = {},
  submitLabel,
}: {
  definition: ModuleDefinition;
  choices: ChoiceMap;
  action: FormAction;
  initialValues?: Record<string, unknown>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {definition.fields.map((field) => {
          const value = initialValues[field.key];
          const inputValue =
            value === null || value === undefined
              ? ""
              : field.type === "date"
                ? String(value).slice(0, 10)
                : String(value);
          const className =
            "mt-1.5 h-10 w-full rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#30333e] outline-none transition focus:border-[#7774e5] focus:ring-4 focus:ring-[#4845d2]/10";

          return (
            <label
              className={`block text-xs font-medium text-[#555b68] ${
                field.type === "textarea" ? "sm:col-span-2" : ""
              }`}
              key={field.key}
            >
              {field.label}
              {field.required && <span className="ml-1 text-red-500">*</span>}
              {field.type === "textarea" ? (
                <textarea
                  className={`${className} h-24 resize-y py-2`}
                  defaultValue={inputValue}
                  maxLength={5000}
                  name={field.key}
                  required={field.required}
                  rows={3}
                />
              ) : field.type === "select" || field.type === "relation" ? (
                <select
                  className={className}
                  defaultValue={inputValue}
                  name={field.key}
                  required={field.required}
                >
                  {!field.required && <option value="">Not set</option>}
                  {(field.type === "select"
                    ? (field.options ?? []).map(({ value: option, label }) => ({
                        id: option,
                        label,
                      }))
                    : choices[field.key] ?? []
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className={className}
                  defaultValue={inputValue}
                  maxLength={field.type === "text" ? 500 : undefined}
                  min={field.type === "number" ? "0" : undefined}
                  name={field.key}
                  required={field.required}
                  step={field.type === "number" ? "0.01" : undefined}
                  type={field.type}
                />
              )}
            </label>
          );
        })}
      </div>
      {state.error && (
        <p
          aria-live="polite"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          role="status"
        >
          {state.success}
        </p>
      )}
      <button
        className="flex h-10 items-center justify-center rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

export function DeleteRecordButton({
  moduleKey,
  recordId,
  action,
}: {
  moduleKey: string;
  recordId: string;
  action: FormAction;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        if (!window.confirm("Delete this record? This action cannot be undone.")) {
          event.preventDefault();
        }
      }}
    >
      <input name="id" type="hidden" value={recordId} />
      <button
        className="rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Deleting..." : "Delete"}
      </button>
      {state.error && (
        <span aria-live="polite" className="text-xs text-red-700" role="alert">
          {state.error}
        </span>
      )}
      {state.success && (
        <span aria-live="polite" className="text-xs text-emerald-700" role="status">
          {state.success}
        </span>
      )}
      <span className="sr-only">{moduleKey}</span>
    </form>
  );
}
