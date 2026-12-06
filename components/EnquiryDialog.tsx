"use client";

import { useEffect, useId, useRef, useState } from "react";
import { enquirySchema, fieldErrors, type EnquiryFieldErrors, type EnquiryResponse } from "@/lib/enquiry";
import { formatPrice, type Unit } from "@/lib/tower";
import { BASE, STATIC_HOST } from "@/lib/site";

type Phase =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "failed"; message: string }
  | { status: "sent"; reference: string; kind: "viewing" | "waiting-list" };

interface Props {
  unit: Unit;
  onClose: () => void;
}

const FIELD_ORDER = ["name", "email", "phone", "message"] as const;

export default function EnquiryDialog({ unit, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [phase, setPhase] = useState<Phase>({ status: "idle" });
  const [errors, setErrors] = useState<EnquiryFieldErrors>({});
  const [message, setMessage] = useState("");
  const uid = useId();
  const waiting = unit.status === "reserved";
  const title = waiting ? `Join the waiting list for home ${unit.id}` : `Book a viewing of home ${unit.id}`;

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  const focusFirstError = (found: EnquiryFieldErrors) => {
    const first = FIELD_ORDER.find((key) => found[key]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase.status === "pending") return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = enquirySchema.safeParse({ ...data, unitId: unit.id });
    if (!parsed.success) {
      const found = fieldErrors(parsed.error);
      setErrors(found);
      focusFirstError(found);
      return;
    }
    setErrors({});
    setPhase({ status: "pending" });
    try {
      let body: EnquiryResponse;
      if (STATIC_HOST) {
        // Static hosting has no server, so the same answer the route handler gives is worked out here.
        await new Promise((done) => setTimeout(done, 400));
        body =
          unit.status === "sold"
            ? { ok: false, error: { code: "unit_sold", message: "That home has been sold. Choose another home." } }
            : { ok: true, reference: `OR-${unit.id}-0001`, kind: unit.status === "reserved" ? "waiting-list" : "viewing" };
      } else {
        const response = await fetch(`${BASE}/api/enquiries`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
          signal: AbortSignal.timeout(10_000),
        });
        body = (await response.json()) as EnquiryResponse;
      }
      if (body.ok) {
        setPhase({ status: "sent", reference: body.reference, kind: body.kind });
        return;
      }
      if (body.error.fields) {
        setErrors(body.error.fields);
        focusFirstError(body.error.fields);
      }
      setPhase({ status: "failed", message: body.error.message });
    } catch {
      setPhase({ status: "failed", message: "The request did not go through. Check your connection and send it again." });
    }
  }

  const describe = (key: keyof EnquiryFieldErrors) => (errors[key] ? `${uid}-${key}-error` : undefined);

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={`${uid}-title`}
      data-lenis-prevent
      data-ui
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="p-6 sm:p-8">
        {phase.status === "sent" ? (
          <div role="status" aria-live="polite">
            <h2 id={`${uid}-title`} className="text-[length:var(--text-xl)] leading-tight">
              {phase.kind === "waiting-list" ? "You are on the waiting list" : "Viewing request sent"}
            </h2>
            <p className="mt-3 text-muted">
              Home {unit.id}, floor {unit.floor}. Keep this reference for when the sales team replies.
            </p>
            <p className="ui nums mt-5 rounded-[var(--radius-md)] border border-line bg-raised px-4 py-3 text-[length:var(--text-lg)] font-semibold" data-testid="reference">
              {phase.reference}
            </p>
            <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => dialog.current?.close()}>
              Back to the floor plan
            </button>
          </div>
        ) : (
          <form ref={form} onSubmit={submit} noValidate className="grid gap-4">
            <div>
              <h2 id={`${uid}-title`} className="text-[length:var(--text-xl)] leading-tight">
                {title}
              </h2>
              <p className="ui nums mt-2 text-[length:var(--text-sm)] text-muted">
                Floor {unit.floor}, {unit.beds} bedroom, {unit.areaM2} m², {formatPrice(unit.price)}
              </p>
            </div>

            <div className="field">
              <label htmlFor={`${uid}-name`}>Full name</label>
              <input
                id={`${uid}-name`}
                name="name"
                className="input"
                autoComplete="name"
                required
                aria-required="true"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={describe("name")}
              />
              {errors.name ? (
                <p id={`${uid}-name-error`} role="alert" className="error">
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor={`${uid}-email`}>Email</label>
              <input
                id={`${uid}-email`}
                name="email"
                type="email"
                inputMode="email"
                className="input"
                autoComplete="email"
                spellCheck={false}
                required
                aria-required="true"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={describe("email")}
              />
              {errors.email ? (
                <p id={`${uid}-email-error`} role="alert" className="error">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor={`${uid}-phone`}>Phone (optional)</label>
              <input
                id={`${uid}-phone`}
                name="phone"
                type="tel"
                inputMode="tel"
                className="input"
                autoComplete="tel"
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={describe("phone")}
              />
              {errors.phone ? (
                <p id={`${uid}-phone-error`} role="alert" className="error">
                  {errors.phone}
                </p>
              ) : null}
            </div>

            <fieldset className="field">
              <legend className="mb-1.5">How would you like to view it?</legend>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: "in-person", label: "In person" },
                  { value: "video", label: "Video call" },
                ].map((option, index) => (
                  <label
                    key={option.value}
                    className="ui flex min-h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 !font-normal has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
                  >
                    <input type="radio" name="viewing" value={option.value} defaultChecked={index === 0} className="h-4 w-4 accent-[var(--accent)]" />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="field">
              <label htmlFor={`${uid}-message`}>Anything we should know? (optional)</label>
              <textarea
                id={`${uid}-message`}
                name="message"
                rows={3}
                className="input [field-sizing:content]"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={`${uid}-count ${describe("message") ?? ""}`.trim()}
              />
              <p id={`${uid}-count`} className="ui nums text-[length:var(--text-xs)] text-muted">
                {message.length} of 600 characters
              </p>
              {errors.message ? (
                <p id={`${uid}-message-error`} role="alert" className="error">
                  {errors.message}
                </p>
              ) : null}
            </div>

            {phase.status === "failed" ? (
              <p role="alert" className="error rounded-[var(--radius-md)] border border-danger px-3 py-2">
                {phase.message}
              </p>
            ) : null}

            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
              <button type="submit" className="btn btn-primary" aria-disabled={phase.status === "pending"}>
                {phase.status === "pending" ? (
                  <>
                    <span className="spinner" data-essential-motion aria-hidden="true" />
                    Sending…
                  </>
                ) : waiting ? (
                  "Join the waiting list"
                ) : (
                  "Send viewing request"
                )}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
