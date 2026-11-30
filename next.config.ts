import type { NextConfig } from "next";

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
          pathname: "/storage/v1/object/**",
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
      pathname: "/storage/v1/object/**",
    });
  }

  return patterns;
}

const nextConfig: NextConfig = {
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
    remotePatterns: buildSupabaseImageRemotePatterns(),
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
