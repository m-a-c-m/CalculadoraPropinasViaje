export const travelCurrencies = [
  "EUR", "USD", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY", "HKD",
  "SGD", "INR", "THB", "KRW", "IDR", "VND", "MXN", "BRL", "ARS", "CLP",
  "COP", "PEN", "AED", "KWD", "MAD", "TRY", "ZAR", "SEK", "NOK", "DKK",
  "ISK", "PLN", "CZK", "HUF",
] as const;

export type TravelCurrency = typeof travelCurrencies[number];

export const travelCategories = ["lodging", "transport", "food", "activities", "shopping", "other"] as const;
export type TravelCategory = typeof travelCategories[number];

export interface TravelExpense {
  day: string;
  category: TravelCategory;
  amount: string;
  currency: TravelCurrency;
}

type BudgetError =
  | { field: "people" | "empty" }
  | { field: "day" | "amount"; row: number }
  | { field: "rate"; currency: TravelCurrency };

const zero = BigInt(0);
const one = BigInt(1);
const ten = BigInt(10);

function positiveInteger(input: string): bigint | null {
  const value = input.trim();
  return /^\d{1,6}$/.test(value) && BigInt(value) > zero ? BigInt(value) : null;
}

// Keep decimal inputs as scaled integers until conversion has been rounded.
function decimal(input: string, precision: number) {
  const match = /^(\d{0,12})(?:[.,](\d{0,12}))?$/.exec(input.trim());
  if (!match) return null;
  const whole = match[1];
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;
  if (fraction.length > precision) return null;
  return { units: BigInt((whole || "0") + fraction), scale: ten ** BigInt(fraction.length) };
}

function round(numerator: bigint, denominator: bigint) {
  return (numerator + denominator / BigInt(2)) / denominator;
}

export function currencyDigits(currency: TravelCurrency) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function calculateTravelBudget(
  base: TravelCurrency,
  peopleInput: string,
  expenses: readonly TravelExpense[],
  rates: Partial<Record<TravelCurrency, string>>,
) {
  const errors: BudgetError[] = [];
  const people = positiveInteger(peopleInput);
  if (people === null) errors.push({ field: "people" });
  if (expenses.length === 0) errors.push({ field: "empty" });

  const factors = new Map<TravelCurrency, { units: bigint; scale: bigint }>([[base, { units: one, scale: one }]]);
  for (const currency of new Set(expenses.map((expense) => expense.currency))) {
    if (currency === base) continue;
    const rate = decimal(rates[currency] ?? "", 12);
    if (rate && rate.units > zero) factors.set(currency, rate);
    else errors.push({ field: "rate", currency });
  }

  const scale = ten ** BigInt(currencyDigits(base));
  const byDay = new Map<number, bigint>();
  const byCategory = new Map<TravelCategory, bigint>();
  let total = zero;

  expenses.forEach((expense, row) => {
    const day = positiveInteger(expense.day);
    const amount = decimal(expense.amount, currencyDigits(expense.currency));
    const rate = factors.get(expense.currency);
    if (day === null) errors.push({ field: "day", row });
    if (!amount) errors.push({ field: "amount", row });
    if (day === null || !amount || !rate) return;

    const converted = round(amount.units * rate.units * scale, amount.scale * rate.scale);
    const dayNumber = Number(day);
    total += converted;
    byDay.set(dayNumber, (byDay.get(dayNumber) ?? zero) + converted);
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? zero) + converted);
  });

  if (errors.length || people === null) return { ok: false as const, errors };
  return {
    ok: true as const,
    total,
    people,
    perPerson: round(total, people),
    byDay: [...byDay].sort(([left], [right]) => left - right),
    byCategory: [...byCategory],
  };
}

export function formatTravelMoney(minorUnits: bigint, currency: TravelCurrency, locale: string) {
  const digits = currencyDigits(currency);
  const scale = ten ** BigInt(digits);
  const fraction = (minorUnits % scale).toString().padStart(digits, "0");
  return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" })
    .formatToParts(minorUnits / scale)
    .map((part) => part.type === "fraction" ? fraction : part.value)
    .join("");
}
