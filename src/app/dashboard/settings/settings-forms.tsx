"use client";

import { useActionState } from "react";
import {
  addCrmMember,
  assignMemberRole,
  saveOrganizationSettings,
  saveProfileSettings,
  type SettingsActionState,
} from "./actions";

const initialState: SettingsActionState = {};

function ActionMessage({ state }: { state: SettingsActionState }) {
  if (state.error) {
    return (
      <p aria-live="polite" className="text-xs text-red-700" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p aria-live="polite" className="text-xs text-emerald-700" role="status">
        {state.success}
      </p>
    );
  }
  return null;
}

export function OrganizationSettingsForm({
  name,
  currency,
}: {
  name: string;
  currency: string;
}) {
  const [state, action, pending] = useActionState(
    saveOrganizationSettings,
    initialState,
  );
  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-[#555b68]">
        Organization name
        <input
          className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e6ec] px-3 text-sm outline-none focus:border-[#7774e5]"
          defaultValue={name}
          maxLength={160}
          name="name"
          required
        />
      </label>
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
      <ActionMessage state={state} />
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Save organization"}
      </button>
    </form>
  );
}

export function ProfileSettingsForm({
  fullName,
  dateFormat,
}: {
  fullName: string;
  dateFormat: string;
}) {
  const [state, action, pending] = useActionState(saveProfileSettings, initialState);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-[#555b68]">
        Display name
        <input
          className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e6ec] px-3 text-sm outline-none focus:border-[#7774e5]"
          defaultValue={fullName}
          maxLength={160}
          name="full_name"
        />
      </label>
      <label className="block text-xs font-medium text-[#555b68]">
        Date format
        <select
          className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm outline-none focus:border-[#7774e5]"
          defaultValue={dateFormat}
          name="date_format"
        >
          <option value="en-US">Month / day / year</option>
          <option value="en-GB">Day / month / year</option>
          <option value="en-IN">Day / month / year (India)</option>
          <option value="en-CA">Year / month / day</option>
        </select>
      </label>
      <ActionMessage state={state} />
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}

export function MemberRoleForm({
  profileId,
  role,
}: {
  profileId: string;
  role: string;
}) {
  const action = assignMemberRole.bind(null);
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input name="profile_id" type="hidden" value={profileId} />
      <select
        aria-label="Member role"
        className="h-8 rounded-md border border-[#e4e6ec] bg-white px-2 text-xs"
        defaultValue={role}
        name="role"
      >
        <option value="member">Member</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </select>
      <button
        className="h-8 rounded-md border border-[#e4e6ec] px-2.5 text-xs font-medium text-[#555b68] hover:bg-[#f7f8fa] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Update"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

export function AddCrmMemberForm() {
  const [state, action, pending] = useActionState(addCrmMember, initialState);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="min-w-60 flex-1 text-xs font-medium text-[#555b68]">
        Google account email
        <input
          autoComplete="email"
          className="mt-1.5 h-9 w-full rounded-lg border border-[#e4e6ec] px-3 text-sm outline-none focus:border-[#7774e5]"
          maxLength={254}
          name="email"
          required
          type="email"
        />
      </label>
      <button
        className="h-9 rounded-lg bg-[#4845d2] px-4 text-xs font-semibold text-white transition hover:bg-[#3936b9] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Adding..." : "Add as Member"}
      </button>
      <div className="w-full">
        <ActionMessage state={state} />
      </div>
    </form>
  );
}
