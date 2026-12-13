import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import {
  MAX_PROOF_FILE_SIZE_BYTES,
  MAX_PROOF_UPLOADS_PER_BOOKING,
  type AllowedProofExtension,
  type AllowedProofMime,
} from "@/lib/proof-constants";

export {
  MAX_PROOF_FILE_SIZE_BYTES,
  MAX_PROOF_UPLOADS_PER_BOOKING,
  type AllowedProofExtension,
  type AllowedProofMime,
};

const MIME_TO_ALLOWED_EXTENSIONS: Record<AllowedProofMime, readonly string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

const MIME_TO_CANONICAL_EXTENSION: Record<AllowedProofMime, AllowedProofExtension> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

type HeaderLike =
  | Pick<Headers, "get">
  | Record<string, string | string[] | null | undefined>;

function readHeader(headers: HeaderLike, key: string): string | null {
  if ("get" in headers && typeof headers.get === "function") {
    return headers.get(key);
  }

  const record = headers as Record<string, string | string[] | null | undefined>;
  const target = key.toLowerCase();
  for (const [k, value] of Object.entries(record)) {
    if (k.toLowerCase() === target) {
      if (Array.isArray(value)) {
        return value[0] ?? null;
      }
      return value ?? null;
    }
  }
  return null;
}

const SAFE_HOST_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*(?::\d{1,5})?$/;
const SAFE_IP_PATTERN = /^[0-9a-fA-F:.,\s-]{3,64}$/;

function sanitizeIpCandidate(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  const first = raw.split(",")[0]?.trim() ?? "";
  if (!first || first.length > 64 || !SAFE_IP_PATTERN.test(first)) {
    return null;
  }
  return first;
}

/**
 * Mengambil alamat IP klien dari header proxy terpercaya.
 * Memprioritaskan header edge yang di-overwrite platform (`x-vercel-forwarded-for`,
 * `cf-connecting-ip`, `x-real-ip`) sebelum fallback `x-forwarded-for` untuk mencegah
 * spoof IP guna melewati rate limit.
 */
export function extractClientIp(headers: HeaderLike): string {
  const vercelIp = sanitizeIpCandidate(
    readHeader(headers, "x-vercel-forwarded-for")
  );
  if (vercelIp) {
    return vercelIp;
  }

  const cloudflareIp = sanitizeIpCandidate(
    readHeader(headers, "cf-connecting-ip")
  );
  if (cloudflareIp) {
    return cloudflareIp;
  }

  const realIp = sanitizeIpCandidate(readHeader(headers, "x-real-ip"));
  if (realIp) {
    return realIp;
  }

  const forwardedFor = sanitizeIpCandidate(
    readHeader(headers, "x-forwarded-for")
  );
  if (forwardedFor) {
    return forwardedFor;
  }

  return "unknown";
}

/**
 * Menyelesaikan base URL situs yang aman terhadap Host Header Injection.
 * Urutan prioritas: `NEXT_PUBLIC_SITE_URL` -> `VERCEL_PROJECT_PRODUCTION_URL`
 * -> `VERCEL_URL` -> header `host` tervalidasi -> `http://localhost:3000`.
 */
export function resolveSafeSiteUrl(requestHeaders?: HeaderLike): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Lanjutkan ke fallback aman
    }
  }

  const vercelProdHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdHost && SAFE_HOST_PATTERN.test(vercelProdHost)) {
    return `https://${vercelProdHost}`;
  }

  const vercelPreviewHost = process.env.VERCEL_URL?.trim();
  if (vercelPreviewHost && SAFE_HOST_PATTERN.test(vercelPreviewHost)) {
    return `https://${vercelPreviewHost}`;
  }

  if (requestHeaders) {
    const rawHost =
      readHeader(requestHeaders, "x-forwarded-host")?.split(",")[0]?.trim() ||
      readHeader(requestHeaders, "host")?.trim() ||
      "";
    if (rawHost && SAFE_HOST_PATTERN.test(rawHost)) {
      const isLocal =
        rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1");
      const rawProto = readHeader(requestHeaders, "x-forwarded-proto")
        ?.split(",")[0]
        ?.trim()
        .toLowerCase();
      const safeProto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : isLocal
            ? "http"
            : "https";
      return `${safeProto}://${rawHost}`;
    }
  }

  return "http://localhost:3000";
}

/**
 * Memverifikasi header `Authorization: Bearer <token>` dengan perbandingan
 * constant-time berbasis digest SHA-256 (tahan timing attack & length leak).
 * Fail-closed apabila secret kosong atau kurang dari 16 karakter.
 */
export function verifyBearerTokenTimingSafe(
  authorizationHeader: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  const cleanSecret = expectedSecret?.trim() ?? "";
  if (cleanSecret.length < 16) {
    return false;
  }

  const cleanAuth = authorizationHeader?.trim() ?? "";
  if (!cleanAuth.toLowerCase().startsWith("bearer ")) {
    return false;
  }

  const presentedToken = cleanAuth.slice(7).trim();
  if (!presentedToken) {
    return false;
  }

  const expectedDigest = createHash("sha256").update(cleanSecret).digest();
  const presentedDigest = createHash("sha256").update(presentedToken).digest();
  return timingSafeEqual(expectedDigest, presentedDigest);
}

/**
 * Menghasilkan hash SHA-256 tersalted (`SHA-256("${salt}:${ip}")`) agar IP mentah
 * tidak pernah disimpan ke database maupun log.
 */
export function hashClientIp(ip: string, salt?: string): string {
  const resolvedSalt = (salt ?? process.env.RATE_LIMIT_SALT ?? "").trim();
  if (!resolvedSalt) {
    throw new Error(
      "RATE_LIMIT_SALT belum dikonfigurasi untuk hashing IP rate limit."
    );
  }

  const normalizedIp = ip.trim() || "unknown";
  return createHash("sha256")
    .update(`${resolvedSalt}:${normalizedIp}`)
    .digest("hex");
}

/**
 * Mendeteksi tipe file bukti transfer berdasarkan magic bytes header file.
 * Mendukung JPEG (FFD8FF), PNG (89504E47), WEBP (RIFF....WEBP), dan PDF (%PDF).
 */
export function detectProofMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedProofMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }

  return null;
}

export type ProofFileValidationResult =
  | {
      ok: true;
      mimeType: AllowedProofMime;
      extension: AllowedProofExtension;
    }
  | {
      ok: false;
      message: string;
    };

/**
 * Memvalidasi file unggahan bukti transfer secara menyeluruh:
 * ukuran (maks 5 MB), tipe MIME, ekstensi nama file, dan kecocokan magic bytes aktual.
 */
export function validatePaymentProofFile(input: {
  fileName: string;
  mimeType: string;
  size: number;
  bytes: Uint8Array;
}): ProofFileValidationResult {
  if (input.size <= 0 || input.bytes.length === 0) {
    return {
      ok: false,
      message: "File bukti transfer kosong. Silakan pilih file yang valid.",
    };
  }

  if (input.size > MAX_PROOF_FILE_SIZE_BYTES || input.bytes.length > MAX_PROOF_FILE_SIZE_BYTES) {
    return {
      ok: false,
      message: "Ukuran file maksimal 5 MB.",
    };
  }

  const detectedMime = detectProofMimeFromMagicBytes(input.bytes);
  if (!detectedMime) {
    return {
      ok: false,
      message:
        "Format file tidak didukung. Gunakan gambar JPG, PNG, WEBP, atau dokumen PDF.",
    };
  }

  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (normalizedMime && normalizedMime !== detectedMime) {
    return {
      ok: false,
      message:
        "Isi file tidak cocok dengan tipe dokumen yang dikirim. Unggah file JPG, PNG, WEBP, atau PDF yang asli.",
    };
  }

  const rawExt = input.fileName.split(".").pop()?.trim().toLowerCase() ?? "";
  const allowedExtensions = MIME_TO_ALLOWED_EXTENSIONS[detectedMime];
  if (!rawExt || !allowedExtensions.includes(rawExt)) {
    return {
      ok: false,
      message:
        "Ekstensi file tidak cocok dengan isi dokumen. Gunakan ekstensi .jpg, .jpeg, .png, .webp, atau .pdf.",
    };
  }

  return {
    ok: true,
    mimeType: detectedMime,
    extension: MIME_TO_CANONICAL_EXTENSION[detectedMime],
  };
}

/**
 * Membuat path penyimpanan aman di bucket privat `payment-proofs`.
 * Pola: `${bookingId}/${timestamp}-${uuid}.${ext}`
 */
export function buildPaymentProofStoragePath(
  bookingId: string,
  extension: AllowedProofExtension,
  timestampMs: number = Date.now(),
  id: string = randomUUID()
): string {
  return `${bookingId}/${timestampMs}-${id}.${extension}`;
}
