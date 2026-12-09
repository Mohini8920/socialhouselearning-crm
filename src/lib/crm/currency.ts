export const crmCurrencyCodes = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
  "SGD",
] as const;

export function readCurrencyCode(settings: unknown): string | null {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return null;
  }
  const currencyCode = Reflect.get(settings, "currency_code");
  return typeof currencyCode === "string" &&
    crmCurrencyCodes.includes(currencyCode as (typeof crmCurrencyCodes)[number])
    ? currencyCode
    : null;
}

export function formatCrmValue(value: number, currencyCode: string | null) {
  if (currencyCode) {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(value);
  }
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(
    value,
  );
}
