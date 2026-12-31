"use client";

import { useState, type FormEvent } from "react";
import { quoteForm, site } from "@/lib/content";
import { attributionFields } from "@/lib/attribution";
import { useSitePhone } from "@/lib/useSitePhone";
import { useRouter } from "next/navigation";

const inputClass =
  "w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 placeholder:text-stone-500 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand";

type Status = "idle" | "submitting" | "success" | "error";

export type SubmittedPayload = {
  name: string;
  phone: string;
  email: string;
  address: string;
  projectType: string;
  details: string;
};

export const LAST_LEAD_KEY = "y2-last-lead";

export function buildBookingHref(payload: SubmittedPayload | null) {
  const base = (site.bookingUrl || "/book").replace(/\/$/, "");
  if (!payload) return base;
  const q = new URLSearchParams();
  if (payload.name) q.set("name", payload.name);
  if (payload.email) q.set("email", payload.email);
  if (payload.phone) q.set("phone", payload.phone);
  if (payload.address) q.set("address", payload.address);
  if (payload.projectType) q.set("projectType", payload.projectType);
  if (payload.details) q.set("details", payload.details);
  const qs = q.toString();
  return qs ? `${base}?${qs}` : base;
}

export default function QuoteForm({
  compact = false,
  webhookUrl,
  source = "y2designandbuild.com",
  formId = "default",
  redirectTo = "/thank-you",
}: {
  compact?: boolean;
  /** Override Make.com webhook (landing pages use a dedicated URL). */
  webhookUrl?: string;
  source?: string;
  /** Unique id suffix so multiple forms on one page don't clash. */
  formId?: string;
  redirectTo?: string;
}) {
  const router = useRouter(); 
  const phone = useSitePhone();
  const [status, setStatus] = useState<Status>("idle");
  const [submitted, setSubmitted] = useState<SubmittedPayload | null>(null);
  const endpoint = webhookUrl || quoteForm.webhookUrl;
  const fieldId = `${formId}-${compact ? "c" : "f"}`;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);

    // Honeypot — silently succeed without firing the webhook
    if ((data.get("bot-field") as string)?.trim()) {
      setStatus("success");
      form.reset();
      return;
    }

    const page = typeof window !== "undefined" ? window.location.pathname : "";
    const payload: SubmittedPayload = {
      name: String(data.get("name") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      email: String(data.get("email") || "").trim(),
      address: String(data.get("address") || "").trim(),
      projectType: String(data.get("projectType") || "").trim(),
      details: String(data.get("details") || "").trim(),
    };

    setStatus("submitting");
    try {
      const body = JSON.stringify({
        ...payload,
        page,
        source,
        submittedAt: new Date().toISOString(),
        ...attributionFields(),
      });
      const post = (url: string) =>
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).then((res) => {
          if (!res.ok) throw new Error(`${url} failed: ${res.status}`);
        });
      // Either destination holding the lead is enough to confirm to the visitor.
      const results = await Promise.allSettled([post(endpoint), post(quoteForm.crmIntakeUrl)]);
      if (results.every((r) => r.status === "rejected")) throw new Error("Lead not delivered");

      // Also submit to Netlify Forms when available (non-blocking)
      data.set("page", page);
      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(data as unknown as Record<string, string>).toString(),
      }).catch(() => {});

      if (redirectTo) {
        // Hand the lead to the thank-you page without putting personal info in the URL.
        try {
          sessionStorage.setItem(LAST_LEAD_KEY, JSON.stringify(payload));
        } catch {}
        form.reset();
        router.push(redirectTo);
        return;
      }

      setSubmitted(payload);
      setStatus("success");
      form.reset();
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    const bookingHref = buildBookingHref(submitted);
    return (
      <div className={`rounded-2xl border border-green-200 bg-green-50 p-6 text-center ${compact ? "" : "mt-8"}`} role="status">
        <svg className="mx-auto h-10 w-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="mt-3 text-lg font-bold text-green-900">{quoteForm.successTitle}</p>
        <p className="mt-1 text-sm text-green-800">{quoteForm.successBody}</p>
        <a
          href={bookingHref}
          className="btn-primary mt-5 inline-flex w-full items-center justify-center sm:w-auto"
        >
          {quoteForm.successBookCta}
        </a>
        <p className="mt-3 text-xs text-green-800/80">
          Or call{" "}
          <a href={`tel:${phone.replace(/\D/g, "")}`} className="font-semibold underline">
            {phone}
          </a>{" "}
          if you&apos;d rather talk first.
        </p>
      </div>
    );
  }

  const form = (
    <form
      className={`space-y-4 ${compact ? "" : "mt-8"}`}
      name={quoteForm.formName}
      method="POST"
      data-netlify="true"
      data-netlify-honeypot="bot-field"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="form-name" value={quoteForm.formName} />
      <input type="hidden" name="page" value="" />
      <p className="hidden" aria-hidden="true">
        <label>
          Don&apos;t fill this out: <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>

      <div>
        <label htmlFor={`qf-name-${fieldId}`} className="sr-only">Full name</label>
        <input id={`qf-name-${fieldId}`} type="text" name="name" placeholder="Full name" required autoComplete="name" className={inputClass} />
      </div>
      <div>
        <label htmlFor={`qf-phone-${fieldId}`} className="sr-only">Phone number</label>
        <input id={`qf-phone-${fieldId}`} type="tel" name="phone" placeholder="Phone number" required autoComplete="tel" className={inputClass} />
      </div>
      <div>
        <label htmlFor={`qf-email-${fieldId}`} className="sr-only">Email address</label>
        <input id={`qf-email-${fieldId}`} type="email" name="email" placeholder="Email address" required autoComplete="email" className={inputClass} />
      </div>
      <div>
        <label htmlFor={`qf-address-${fieldId}`} className="sr-only">Project address</label>
        <input id={`qf-address-${fieldId}`} type="text" name="address" placeholder="Project address" autoComplete="street-address" className={inputClass} />
      </div>
      <div>
        <label htmlFor={`qf-type-${fieldId}`} className="sr-only">Project type</label>
        <select id={`qf-type-${fieldId}`} name="projectType" defaultValue="" required className={inputClass}>
          <option value="" disabled>Project type</option>
          {quoteForm.projectTypes.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`qf-details-${fieldId}`} className="sr-only">Project details</label>
        <textarea
          id={`qf-details-${fieldId}`}
          name="details"
          placeholder="Tell us about your project..."
          rows={compact ? 3 : 4}
          className={inputClass}
        />
      </div>

      {status === "error" && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {quoteForm.errorBody}{" "}
          <a href={`mailto:${site.email}`} className="font-semibold underline">{site.email}</a>
          {" · "}
          <a href={`tel:${phone.replace(/\D/g, "")}`} className="font-semibold underline">{phone}</a>
        </p>
      )}

      <button type="submit" disabled={status === "submitting"} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-70">
        {status === "submitting" ? "Sending..." : "Get My Free Quote"}
      </button>
      <p className={`text-center text-xs ${compact ? "text-muted" : "text-white/60"}`}>{quoteForm.reassurance}</p>
    </form>
  );

  if (compact) return form;

  return (
    <section className="section-pad bg-brand-dark text-white" id="quote">
      <div className="container-page max-w-xl">
        <h2 className="text-center text-3xl font-bold">Get Your Free Renovation Quote</h2>
        <p className="mt-2 text-center text-white/70">
          Tell us about your project — or call{" "}
          <a href={`tel:${phone.replace(/\D/g, "")}`} className="font-bold text-white hover:text-accent">
            {phone}
          </a>{" "}
          to talk now.
        </p>
        {form}
      </div>
    </section>
  );
}
