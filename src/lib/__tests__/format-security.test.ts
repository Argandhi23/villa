import { describe, expect, it } from "vitest";
import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatPercentageId,
  formatRupiah,
  getTodayJakartaIso,
  parseIsoDateStrict,
} from "@/lib/format";
import {
  buildPaymentProofStoragePath,
  detectProofMimeFromMagicBytes,
  extractClientIp,
  hashClientIp,
  MAX_PROOF_FILE_SIZE_BYTES,
  validatePaymentProofFile,
} from "@/lib/security";

describe("format helpers", () => {
  it("memformat Rupiah tanpa desimal dan tanpa non-breaking space", () => {
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(1_750_000)).toBe("Rp 1.750.000");
    expect(formatRupiah(-500_000)).toBe("-Rp 500.000");
    expect(formatRupiah(1_750_000)).not.toContain("\u00A0");
  });

  it("memvalidasi tanggal ISO secara ketat dan memformat tanggal Indonesia", () => {
    expect(parseIsoDateStrict("2026-02-30")).toBeNull();
    expect(parseIsoDateStrict("2024-02-29")).not.toBeNull();
    expect(formatDateId("2026-12-18", { includeWeekday: true })).toContain(
      "Jumat"
    );
    expect(formatDateRangeId("2026-12-18", "2026-12-20")).toBe(
      "18 Des 2026 – 20 Des 2026"
    );
    expect(formatDateTimeWib("2026-12-10T07:30:00Z")).toContain("WIB");
    expect(formatPercentageId(75.5)).toBe("75,5%");
    // 2026-12-10 18:00 UTC = 2026-12-11 01:00 WIB
    expect(getTodayJakartaIso(new Date("2026-12-10T18:00:00Z"))).toBe(
      "2026-12-11"
    );
  });
});

describe("security helpers", () => {
  it("mengekstrak IP pertama dari x-forwarded-for dan melakukan salted SHA-256 hash", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
    });

    const ip = extractClientIp(headers);
    expect(ip).toBe("203.0.113.10");

    const hashA = hashClientIp(ip, "salt-rahasia-1");
    const hashB = hashClientIp(ip, "salt-rahasia-2");
    expect(hashA).toHaveLength(64);
    expect(hashA).not.toContain(ip);
    expect(hashA).not.toBe(hashB);
    expect(hashClientIp(ip, "salt-rahasia-1")).toBe(hashA);
  });

  it("memvalidasi magic bytes JPEG, PNG, WEBP, dan PDF serta menolak file palsu/kebesaran", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
    const htmlBytes = new TextEncoder().encode("<html>bad</html>");

    expect(detectProofMimeFromMagicBytes(jpegBytes)).toBe("image/jpeg");
    expect(detectProofMimeFromMagicBytes(pngBytes)).toBe("image/png");
    expect(detectProofMimeFromMagicBytes(webpBytes)).toBe("image/webp");
    expect(detectProofMimeFromMagicBytes(pdfBytes)).toBe("application/pdf");
    expect(detectProofMimeFromMagicBytes(htmlBytes)).toBeNull();

    expect(
      validatePaymentProofFile({
        fileName: "bukti-dp.jpeg",
        mimeType: "image/jpeg",
        size: jpegBytes.length,
        bytes: jpegBytes,
      })
    ).toEqual({ ok: true, mimeType: "image/jpeg", extension: "jpg" });

    expect(
      validatePaymentProofFile({
        fileName: "palsu.jpg",
        mimeType: "image/jpeg",
        size: htmlBytes.length,
        bytes: htmlBytes,
      }).ok
    ).toBe(false);

    expect(
      validatePaymentProofFile({
        fileName: "kebesaran.pdf",
        mimeType: "application/pdf",
        size: MAX_PROOF_FILE_SIZE_BYTES + 1,
        bytes: pdfBytes,
      }).ok
    ).toBe(false);
  });

  it("membentuk storage path payment-proofs yang aman", () => {
    expect(
      buildPaymentProofStoragePath(
        "booking-uuid-1",
        "jpg",
        1730000000000,
        "file-uuid-2"
      )
    ).toBe("booking-uuid-1/1730000000000-file-uuid-2.jpg");
  });
});
