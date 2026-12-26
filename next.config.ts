import type { NextConfig } from "next";

const api = (process.env.ADMIN_API_URL || "http://localhost:8001").replace(/\/$/, "");
const media = (process.env.MEDIA_ORIGIN || api).replace(/\/$/, "");
const dev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  // Videos inside a page that is being written.
  "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com",
  `connect-src 'self'${dev ? " ws://localhost:3001 ws://127.0.0.1:3001" : ""}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  // The browser only ever talks to this address, so the admin cookie stays on it.
  async rewrites() {
    return [
      { source: "/api/panel/:path*", destination: `${api}/api/panel/:path*/` },
      { source: "/ws/:path*", destination: `${api}/ws/:path*/` },
      { source: "/media/:path*", destination: `${media}/media/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
        ],
      },
    ];
  },
};

export default nextConfig;
