import { NextResponse } from "next/server";
import { enquirySchema, fieldErrors, type EnquiryResponse } from "@/lib/enquiry";
import { findUnit } from "@/lib/tower";

/**
 * Accepted limit: enquiries are kept in process memory so the flow runs with no database.
 * A production build would write to a CRM or a Postgres table and send a confirmation email.
 */
const received: { reference: string; unitId: string; at: string }[] = [];

function reply(body: EnquiryResponse, status: number) {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return reply({ ok: false, error: { code: "invalid_json", message: "The request body must be JSON." } }, 400);
  }

  const parsed = enquirySchema.safeParse(payload);
  if (!parsed.success) {
    return reply(
      {
        ok: false,
        error: { code: "validation_failed", message: "Check the highlighted fields.", fields: fieldErrors(parsed.error) },
      },
      422,
    );
  }

  const unit = findUnit(parsed.data.unitId);
  if (!unit) {
    return reply({ ok: false, error: { code: "unit_not_found", message: "That home is not in this building." } }, 404);
  }
  if (unit.status === "sold") {
    return reply({ ok: false, error: { code: "unit_sold", message: "That home has been sold. Choose another home." } }, 409);
  }

  const reference = `OR-${unit.id}-${String(received.length + 1).padStart(4, "0")}`;
  received.push({ reference, unitId: unit.id, at: new Date().toISOString() });
  if (received.length > 500) received.shift();

  return reply({ ok: true, reference, kind: unit.status === "reserved" ? "waiting-list" : "viewing" }, 201);
}
