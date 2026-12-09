export const crmDateFormats = ["en-US", "en-GB", "en-IN", "en-CA"] as const;

export function readDateFormat(preferences: unknown) {
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
    return undefined;
  }
  const dateFormat = Reflect.get(preferences, "date_format");
  return typeof dateFormat === "string" &&
    crmDateFormats.includes(dateFormat as (typeof crmDateFormats)[number])
    ? dateFormat
    : undefined;
}
