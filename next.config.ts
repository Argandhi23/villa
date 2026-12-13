import type { NextConfig } from "next";

function resolveSupabaseOrigin(): string {
  const fallbackOrigin = "https://hfhffjbzyxwbyhnidqsx.supabase.co";
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!envUrl) {
    return fallbackOrigin;
  }

  try {
    const parsed = new URL(envUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Gunakan origin fallback bawaan bila URL tidak valid
  }

  return fallbackOrigin;
}

function buildSupabaseImageRemotePatterns(): NonNullable<
  NextConfig["images"]
>["remotePatterns"] {
  const patterns: NonNullable<
    NonNullable<NextConfig["images"]>["remotePatterns"]
  > = [];

  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        patterns.push({
          protocol: parsed.protocol === "http:" ? "http" : "https",
          hostname: parsed.hostname,
          ...(parsed.port ? { port: parsed.port } : {}),
          // Ketat hanya bucket publik galeri agar /_next/image tidak pernah
          // mem-proxy atau men-cache Signed URL bukti pembayaran privat di CDN.
          pathname: "/storage/v1/object/public/villa-gallery/**",
        });
      }
    } catch {
      // Abaikan URL tidak valid dan gunakan fallback bawaan
    }
  }

  const fallbackHostname = "hfhffjbzyxwbyhnidqsx.supabase.co";
  if (!patterns.some((item) => item.hostname === fallbackHostname)) {
    patterns.push({
      protocol: "https",
      hostname: fallbackHostname,
      pathname: "/storage/v1/object/public/villa-gallery/**",
    });
  }

  return patterns;
}

function buildContentSecurityPolicy(): string {
  const isDev = process.env.NODE_ENV === "development";
  const supabaseOrigin = resolveSupabaseOrigin();
  const fallbackOrigin = "https://hfhffjbzyxwbyhnidqsx.supabase.co";
  const allowedOrigins = Array.from(new Set([supabaseOrigin, fallbackOrigin])).join(
    " "
  );

  const scriptSrc = isDev
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${allowedOrigins}`,
    "font-src 'self' data:",
    `connect-src 'self' ${allowedOrigins}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  // Sembunyikan header X-Powered-By: Next.js untuk mengurangi fingerprinting
  poweredByHeader: false,
  // Classic App Router (tanpa Cache Components agar integrasi cookie @supabase/ssr deterministik)
  experimental: {
    serverActions: {
      // Izinkan unggahan bukti transfer maks 5 MB (+ overhead multipart) masuk ke validasi Server Action
      bodySizeLimit: "7mb",
    },
    optimizePackageImports: ["lucide-react", "@base-ui/react"],
    staleTimes: {
      // Cache Router sisi klien 30 dtk untuk rute dinamis (Admin/Booking) agar pindah halaman bolak-balik instan;
      // otomatis diinvalidasi setiap kali Server Action memanggil revalidatePath / updateTag.
      dynamic: 30,
      static: 180,
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Cache optimasi gambar di Edge selama 31 hari agar egress Supabase Storage Free Tier sangat hemat
    minimumCacheTTL: 2678400,
    remotePatterns: buildSupabaseImageRemotePatterns(),
  },
  async headers() {
    const securityHeaders = [
      {
        key: "Content-Security-Policy",
        value: buildContentSecurityPolicy(),
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      {
        key: "X-Frame-Options",
        value: "DENY",
      },
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
      },
      {
        key: "X-DNS-Prefetch-Control",
        value: "on",
      },
    ];

    const privateNoStoreHeaders = [
      {
        key: "Cache-Control",
        value: "no-store, no-cache, must-revalidate, private",
      },
      {
        key: "X-Robots-Tag",
        value: "noindex, nofollow",
      },
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/admin/:path*",
        headers: privateNoStoreHeaders,
      },
      {
        source: "/api/:path*",
        headers: privateNoStoreHeaders,
      },
      {
        source: "/cek-pesanan",
        headers: privateNoStoreHeaders,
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
