/** Where the site is served from. Empty on a root domain; "/KreatifyLabs-Property-Launch" on GitHub Pages. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefix a file in /public with the base path. */
export const asset = (path: string) => `${BASE}${path}`;

/** True for the static build (GitHub Pages), which has no server for the enquiry endpoint. */
export const STATIC_HOST = process.env.NEXT_PUBLIC_STATIC === "1";
