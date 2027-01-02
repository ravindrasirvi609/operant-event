import type { NextConfig } from "next";

const SECURITY_HEADERS = [
  // No other site may show these pages in a frame and steal clicks. Our own PDF preview may.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Links in emails carry tokens: other sites get our address at most, never the path.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  // Bottom left, the default, covers the account menu while developing.
  devIndicators: { position: "bottom-right" },
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
};

export default nextConfig;
