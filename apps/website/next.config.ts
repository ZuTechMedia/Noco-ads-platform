import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp", "qrcode", "pdf-lib", "archiver", "@prisma/client"],
  // Ad text needs real font files on Vercel. src/lib/creative/fonts.ts loads them.
  outputFileTracingIncludes: {
    "/**": ["./fonts/**/*"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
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
