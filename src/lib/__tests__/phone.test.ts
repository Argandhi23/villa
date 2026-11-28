import { describe, expect, it } from "vitest";
import {
  formatWhatsappDisplay,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
} from "@/lib/phone";

describe("normalizeIndonesianPhone", () => {
  it("menormalisasi awalan 08, +628, dan 628 menjadi format kanonik 628...", () => {
    expect(normalizeIndonesianPhone("081234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+6281234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("6281234567890")).toBe("6281234567890");
  });

  it("menghapus spasi, strip, titik, dan tanda kurung serta menangani +62 (0)8...", () => {
    expect(normalizeIndonesianPhone(" 0812-3456-7890 ")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("(0812) 3456.7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+62 (0) 812-3456-7890")).toBe(
      "6281234567890"
    );
    expect(normalizeIndonesianPhone("620812-3456-7890")).toBe("6281234567890");
  });

  it("menerima batas panjang valid 10 hingga 15 digit", () => {
    // 10 digit: 628 + 7 digit
    expect(normalizeIndonesianPhone("081234567")).toBe("6281234567");
    // 15 digit: 628 + 12 digit
    expect(normalizeIndonesianPhone("08123456789012")).toBe("628123456789012");
  });

  it("menolak nomor di luar panjang 10–15 digit, bukan seluler Indonesia, atau mengandung huruf", () => {
    expect(normalizeIndonesianPhone("")).toBeNull();
    expect(normalizeIndonesianPhone("   ")).toBeNull();
    expect(normalizeIndonesianPhone("08123456")).toBeNull(); // 9 digit setelah normalisasi
    expect(normalizeIndonesianPhone("081234567890123")).toBeNull(); // 16 digit setelah normalisasi
    expect(normalizeIndonesianPhone("0215551234")).toBeNull(); // telepon rumah
    expect(normalizeIndonesianPhone("+15551234567")).toBeNull(); // luar negeri
    expect(normalizeIndonesianPhone("627123456789")).toBeNull(); // bukan 628
    expect(normalizeIndonesianPhone("0812abc7890")).toBeNull(); // huruf
    expect(normalizeIndonesianPhone("++6281234567890")).toBeNull(); // plus ganda
    expect(normalizeIndonesianPhone("81234567890")).toBeNull(); // tanpa 0 atau 62
  });
});

describe("isValidIndonesianPhone & formatWhatsappDisplay", () => {
  it("mengembalikan status validitas yang konsisten", () => {
    expect(isValidIndonesianPhone("0812-3456-7890")).toBe(true);
    expect(isValidIndonesianPhone("021-5551234")).toBe(false);
  });

  it("memformat nomor valid untuk tampilan UI yang rapi", () => {
    expect(formatWhatsappDisplay("081234567890")).toBe("+62 812-3456-7890");
    expect(formatWhatsappDisplay("6281234567890")).toBe("+62 812-3456-7890");
    expect(formatWhatsappDisplay("invalid")).toBe("invalid");
  });
});
