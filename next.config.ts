import type { NextConfig } from "next";

// PAGES=1 builds the static copy for GitHub Pages, served from /KreatifyLabs-Property-Launch.
const pages = process.env.PAGES === "1";
const basePath = pages ? "/KreatifyLabs-Property-Launch" : "";

const nextConfig: NextConfig = {
  ...(pages ? { output: "export" as const, basePath, images: { unoptimized: true } } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_STATIC: pages ? "1" : "" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
