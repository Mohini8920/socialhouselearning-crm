"use client";

import { useEffect, useState } from "react";

export function FollowUpStatus({
  date,
  label,
  status,
}: {
  date: string | null;
  label: string;
  status: string;
}) {
  const [overdue, setOverdue] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const dueAt = date ? new Date(date).getTime() : Number.NaN;
      setOverdue(status === "pending" && dueAt < Date.now());
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [date, status]);

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-medium capitalize ${
        overdue ? "bg-red-50 text-red-700" : "bg-[#f1f2f5] text-[#59606e]"
      }`}
    >
      {overdue ? "Overdue" : label}
    </span>
  );
}
