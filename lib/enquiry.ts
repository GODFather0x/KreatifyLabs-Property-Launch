import { z } from "zod";

export const enquirySchema = z.object({
  unitId: z.string().regex(/^\d{3,4}$/, "Choose a home first."),
  name: z.string().trim().min(2, "Enter your full name.").max(80, "Use 80 characters or fewer."),
  email: z.email("Enter an email address like name@example.com.").max(120),
  phone: z
    .string()
    .trim()
    .max(24, "Use 24 characters or fewer.")
    .regex(/^[+()\d\s-]*$/, "Use digits, spaces and + only.")
    .optional()
    .or(z.literal("")),
  viewing: z.enum(["in-person", "video"]),
  message: z.string().trim().max(600, "Use 600 characters or fewer.").optional().or(z.literal("")),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

export type EnquiryFieldErrors = Partial<Record<keyof EnquiryInput, string>>;

export function fieldErrors(error: z.ZodError): EnquiryFieldErrors {
  const out: EnquiryFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof EnquiryInput | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export type EnquiryResponse =
  | { ok: true; reference: string; kind: "viewing" | "waiting-list" }
  | { ok: false; error: { code: string; message: string; fields?: EnquiryFieldErrors } };
