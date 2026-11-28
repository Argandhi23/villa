import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Classic App Router (tanpa Cache Components agar integrasi cookie @supabase/ssr deterministik)
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "hfhffjbzyxwbyhnidqsx.supabase.co",
        pathname: "/storage/v1/object/**",
      },
    ],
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
