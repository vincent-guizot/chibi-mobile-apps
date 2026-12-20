import type { NextConfig } from "next";

/**
 * Semua request ke `/api/*` diteruskan ke NestJS API, sehingga cookie refresh
 * token (httpOnly) tetap first-party dan tidak perlu CORS di browser.
 * Socket.io terhubung langsung ke API (NEXT_PUBLIC_WS_URL).
 */
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:3100";

if (process.env.CHIBI_DEPLOY_ENV === "production") {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
    throw new Error("Matikan mode demo untuk deployment production.");
  }
  for (const key of ["NEXT_PUBLIC_WS_URL", "NEXT_PUBLIC_TERMS_URL", "NEXT_PUBLIC_PRIVACY_POLICY_URL"] as const) {
    const value = process.env[key];
    if (!value || !URL.canParse(value) || new URL(value).protocol !== "https:") {
      throw new Error(`${key} harus diisi dengan URL HTTPS publik.`);
    }
  }
  if (!process.env.API_INTERNAL_URL || !URL.canParse(process.env.API_INTERNAL_URL) || !["http:", "https:"].includes(new URL(process.env.API_INTERNAL_URL).protocol)) {
    throw new Error("API_INTERNAL_URL wajib diisi untuk deployment production.");
  }
}

const nextConfig: NextConfig = {
  distDir: process.env.CHIBI_NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  async rewrites() {
    // Mode demo tidak memanggil API sama sekali.
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return [];
    return [{ source: "/api/:path*", destination: `${API_INTERNAL_URL}/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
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
