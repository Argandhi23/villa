import { createHash, randomUUID } from "node:crypto";

export const MAX_PROOF_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PROOF_UPLOADS_PER_BOOKING = 5;

export type AllowedProofMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export type AllowedProofExtension = "jpg" | "png" | "webp" | "pdf";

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

/**
 * Mengambil alamat IP klien dari header proxy Vercel (`x-forwarded-for` entri pertama
 * atau `x-real-ip`). Mengembalikan `"unknown"` jika tidak tersedia.
 */
export function extractClientIp(headers: HeaderLike): string {
  const forwardedFor = readHeader(headers, "x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = readHeader(headers, "x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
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
