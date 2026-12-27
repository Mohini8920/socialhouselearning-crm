import "server-only";

type SendInvitationEmailResult =
  | { ok: true }
  | { ok: false; reason: "configuration" | "delivery" };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[character] ?? character;
  });
}

export function hasResendConfiguration() {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() &&
      process.env.RESEND_FROM_EMAIL?.trim(),
  );
}

// Send Supabase's generated one-time link without using Supabase SMTP.
export async function sendCrmInvitationEmail(
  recipient: string,
  actionLink: string,
): Promise<SendInvitationEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return { ok: false, reason: "configuration" };
  }

  const safeLink = escapeHtml(actionLink);
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: "You’re invited to Social House Learning CRM",
        html: [
          "<div style=\"font-family:Arial,sans-serif;line-height:1.6;color:#252833\">",
          "<h1 style=\"font-size:22px\">You’re invited to Social House Learning CRM</h1>",
          "<p>An administrator has invited you to join the CRM workspace.</p>",
          `<p><a href="${safeLink}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#4845d2;color:#fff;text-decoration:none">Confirm invitation and set your password</a></p>`,
          "<p>If the button doesn’t work, copy this link into your browser:</p>",
          `<p style="word-break:break-all">${safeLink}</p>`,
          "<p>If you weren’t expecting this invitation, you can ignore this email.</p>",
          "</div>",
        ].join(""),
        text: [
          "You’re invited to Social House Learning CRM.",
          "An administrator has invited you to join the CRM workspace.",
          `Accept the invitation and set your password: ${actionLink}`,
          "If you weren’t expecting this invitation, you can ignore this email.",
        ].join("\n\n"),
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.error(
      "Could not reach Resend to send CRM invitation:",
      error instanceof Error ? error.message : "Unknown network error.",
    );
    return { ok: false, reason: "delivery" };
  }

  if (!response.ok) {
    console.error("Resend rejected CRM invitation email:", response.status);
    return { ok: false, reason: "delivery" };
  }

  return { ok: true };
}
