"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  calculateTravelBudget, currencyDigits, formatTravelMoney, travelCategories, travelCurrencies,
  type TravelCategory, type TravelCurrency,
} from "@/lib/travelBudget";
import styles from "./TravelBudget.module.css";

const copy = {
  es: {
    base: "Moneda del resumen", people: "Número de personas", expenses: "Gastos",
    expense: "Gasto", day: "Día del viaje", category: "Categoría", amount: "Importe", currency: "Moneda",
    add: "Añadir gasto", remove: "Eliminar", rates: "Tipos de cambio",
    rateHelp: "Indica cuántas unidades de la moneda del resumen equivalen a 1 unidad de cada moneda del gasto. Admite coma o punto decimal, sin separadores de miles.",
    precision: "Decimales admitidos", numberHelp: "Usa coma o punto decimal, sin separadores de miles.",
    calculate: "Calcular presupuesto", summary: "Resumen del presupuesto de viaje",
    total: "Total del grupo", perPerson: "Total por persona", byDay: "Por día", byCategory: "Por categoría",
    print: "Imprimir resumen", updated: "Resumen calculado.",
    invalid: "Revisa los campos indicados para calcular el presupuesto.",
    integerError: "Escribe un entero entre 1 y 999 999.",
    amountError: "Escribe un importe no negativo con hasta 12 cifras enteras y los decimales indicados.",
    rateError: "Escribe un tipo positivo con hasta 12 cifras enteras y 12 decimales.",
    empty: "Añade al menos un gasto.",
    rounding: "Cada gasto convertido se redondea a la unidad mínima de la moneda del resumen. El total por persona es la media redondeada.",
    categories: { lodging: "Alojamiento", transport: "Transporte", food: "Comida", activities: "Actividades", shopping: "Compras", other: "Otros" },
  },
  en: {
    base: "Summary currency", people: "Number of people", expenses: "Expenses",
    expense: "Expense", day: "Trip day", category: "Category", amount: "Amount", currency: "Currency",
    add: "Add expense", remove: "Remove", rates: "Exchange rates",
    rateHelp: "Enter how many units of the summary currency equal 1 unit of each expense currency. Use a decimal point or comma, with no thousands separators.",
    precision: "Decimal places allowed", numberHelp: "Use a decimal point or comma, with no thousands separators.",
    calculate: "Calculate budget", summary: "Travel budget summary",
    total: "Group total", perPerson: "Total per person", byDay: "By day", byCategory: "By category",
    print: "Print summary", updated: "Summary calculated.",
    invalid: "Check the highlighted fields to calculate the budget.",
    integerError: "Enter a whole number from 1 to 999,999.",
    amountError: "Enter a non-negative amount with up to 12 whole digits and the stated decimal places.",
    rateError: "Enter a positive rate with up to 12 whole digits and 12 decimal places.",
    empty: "Add at least one expense.",
    rounding: "Each converted expense is rounded to the smallest unit of the summary currency. The total per person is the rounded average.",
    categories: { lodging: "Lodging", transport: "Transport", food: "Food", activities: "Activities", shopping: "Shopping", other: "Other" },
  },
};

const panel = "min-w-0 space-y-3 rounded-xl border border-border/30 bg-surface/40 p-4";
const input = "mt-1 min-h-11 w-full rounded-lg border border-text-muted bg-background px-3 py-2 text-base text-text";
const inputInvalid = input.replace("border-text-muted", "border-red-400");
const button = "min-h-11 rounded-lg border border-border px-4 py-2 font-medium hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (props: {
  id: string; className: string; "aria-invalid": true | undefined; "aria-describedby": string | undefined;
}) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children({
        id, className: error ? inputInvalid : input, "aria-invalid": error ? true : undefined,
        "aria-describedby": [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
      })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-400">{error}</p>}
    </div>
  );
}

const currencyOptions = travelCurrencies.map((currency) => <option key={currency}>{currency}</option>);

export default function TravelBudget({ locale }: { locale: string }) {
  const language = locale === "en" ? "en" : "es";
  const t = copy[language];
  const initialBase = language === "en" ? "USD" : "EUR";
  const [base, setBase] = useState<TravelCurrency>(initialBase);
  const [rows, setRows] = useState<{ id: number; currency: TravelCurrency }[]>([{ id: 0, currency: initialBase }]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ReturnType<typeof calculateTravelBudget> | null>(null);
  const nextId = useRef(1);
  const formRef = useRef<HTMLFormElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const summaryId = useId();
  const currencies = [...new Set(rows.map((row) => row.currency))].filter((currency) => currency !== base);
  const errors = result?.ok === false ? result.errors : [];
  const rateKey = (currency: TravelCurrency) => `${currency}/${base}`;
  const money = (value: bigint) => formatTravelMoney(value, base, language === "es" ? "es-ES" : "en-US");

  useEffect(() => {
    if (result?.ok) summaryRef.current?.focus();
    else if (result) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [result]);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    setResult(calculateTravelBudget(base, value("people"), rows.map(({ id, currency }) => ({
      currency, day: value(`day-${id}`), category: value(`category-${id}`) as TravelCategory,
      amount: value(`amount-${id}`),
    })), Object.fromEntries(currencies.map((currency) => [currency, rates[rateKey(currency)]]))));
  }

  return (
    <div className="space-y-5 text-text">
      {/* The native form never makes a request, including before hydration. */}
      <form ref={formRef} method="dialog" className="space-y-4" onSubmit={calculate} onChange={() => setResult(null)} noValidate>
        <div className={`${panel} grid gap-3 !space-y-0 sm:grid-cols-2`}>
          <Field label={t.base}>{(props) =>
            <select {...props} value={base} onChange={(event) => setBase(event.target.value as TravelCurrency)}>{currencyOptions}</select>
          }</Field>
          <Field label={t.people} error={errors.some((error) => error.field === "people") ? t.integerError : undefined}>{(props) =>
            <input {...props} name="people" inputMode="numeric" defaultValue="1" required />
          }</Field>
        </div>
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">{t.expenses}</h2>
          <p className="text-sm text-text-muted">{t.numberHelp}</p>
          {rows.map(({ id, currency }, index) => (
            <fieldset key={id} className={panel}>
              <legend className="px-1 text-sm font-semibold">{t.expense} {index + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label={t.day} error={errors.some((error) => error.field === "day" && error.row === index) ? t.integerError : undefined}>{(props) =>
                  <input {...props} name={`day-${id}`} inputMode="numeric" defaultValue="1" required />
                }</Field>
                <Field label={t.category}>{(props) =>
                  <select {...props} name={`category-${id}`}>{travelCategories.map((category) =>
                    <option key={category} value={category}>{t.categories[category]}</option>
                  )}</select>
                }</Field>
                <Field label={t.currency}>{(props) =>
                  <select {...props} value={currency} onChange={(event) => {
                    const selected = event.target.value as TravelCurrency;
                    setRows((current) => current.map((row) => row.id === id ? { id, currency: selected } : row));
                  }}>{currencyOptions}</select>
                }</Field>
                <Field label={t.amount} hint={`${t.precision}: ${currencyDigits(currency)}`}
                  error={errors.some((error) => error.field === "amount" && error.row === index) ? t.amountError : undefined}>{(props) =>
                    <input {...props} name={`amount-${id}`} inputMode="decimal" required />
                }</Field>
              </div>
              <button type="button" className={button} aria-label={`${t.remove} · ${t.expense} ${index + 1}`} onClick={() => {
                setRows((current) => current.filter((row) => row.id !== id));
                setResult(null);
                addRef.current?.focus();
              }}>{t.remove}</button>
            </fieldset>
          ))}
          <button ref={addRef} type="button" className={button} onClick={() => {
            const id = nextId.current++;
            setRows((current) => [...current, { id, currency: base }]);
            setResult(null);
          }}>{t.add}</button>
        </div>
        {currencies.length > 0 && (
          <fieldset className={panel}>
            <legend className="px-1 text-sm font-semibold">{t.rates}</legend>
            <p className="text-sm text-text-muted">{t.rateHelp}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {currencies.map((currency) => (
                <Field key={rateKey(currency)} label={`1 ${currency} → ${base}`}
                  error={errors.some((error) => error.field === "rate" && error.currency === currency) ? t.rateError : undefined}>{(props) =>
                    <input {...props} inputMode="decimal" required value={rates[rateKey(currency)] ?? ""} onChange={(event) => {
                      const rate = event.target.value;
                      setRates((current) => ({ ...current, [rateKey(currency)]: rate }));
                    }} />
                }</Field>
              ))}
            </div>
          </fieldset>
        )}
        <button type="submit" className={`${button} border-primary/60 bg-primary/15 text-primary`}>{t.calculate}</button>
      </form>

      <p role="status" className={errors.length ? "text-sm font-medium" : "sr-only"}>
        {errors.some((error) => error.field === "empty") ? t.empty : errors.length ? t.invalid : result?.ok ? t.updated : ""}
      </p>
      {result?.ok && (
        <section className={`${panel} ${styles.summary}`} aria-labelledby={summaryId}>
          <h2 ref={summaryRef} id={summaryId} tabIndex={-1} className="text-lg font-semibold">{t.summary}</h2>
          <dl className="space-y-1">
            <dt>{t.people}</dt><dd className="font-semibold">{result.people.toString()}</dd>
            <dt>{t.total}</dt><dd className="break-all font-semibold">{money(result.total)}</dd>
            <dt>{t.perPerson}</dt><dd className="break-all font-semibold">{money(result.perPerson)}</dd>
          </dl>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">{t.byDay}</h3>
              <dl>{result.byDay.map(([day, value]) => (
                <div key={day} className="grid grid-cols-2 gap-2 py-1">
                  <dt>{t.day} {day}</dt><dd className="break-all text-right">{money(value)}</dd>
                </div>
              ))}</dl>
            </div>
            <div>
              <h3 className="font-semibold">{t.byCategory}</h3>
              <dl>{result.byCategory.map(([category, value]) => (
                <div key={category} className="grid grid-cols-2 gap-2 py-1">
                  <dt>{t.categories[category]}</dt><dd className="break-all text-right">{money(value)}</dd>
                </div>
              ))}</dl>
            </div>
          </div>
          <p className="text-sm text-text-muted">{t.rounding}</p>
          <button type="button" className={button} onClick={() => window.print()}>{t.print}</button>
        </section>
      )}
    </div>
  );
}
