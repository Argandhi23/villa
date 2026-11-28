import { describe, expect, it } from "vitest";
import { sanitizeAdminRedirectPath } from "@/lib/admin-redirect";

describe("sanitizeAdminRedirectPath", () => {
  it("mengizinkan path internal /admin yang valid beserta query string", () => {
    expect(sanitizeAdminRedirectPath("/admin")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin/pemesanan")).toBe(
      "/admin/pemesanan"
    );
    expect(
      sanitizeAdminRedirectPath("/admin/pemesanan?status=confirmed&page=2")
    ).toBe("/admin/pemesanan?status=confirmed&page=2");
    expect(
      sanitizeAdminRedirectPath("/admin/pemesanan/550e8400-e29b-41d4-a716-446655440000")
    ).toBe("/admin/pemesanan/550e8400-e29b-41d4-a716-446655440000");
  });

  it("menolak open redirect, path di luar /admin, dan prefix palsu", () => {
    expect(sanitizeAdminRedirectPath(null)).toBe("/admin");
    expect(sanitizeAdminRedirectPath("")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("https://evil.example/admin")).toBe(
      "/admin"
    );
    expect(sanitizeAdminRedirectPath("//evil.example/admin")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin-evil")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/booking")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin\\..\\etc")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin/pemesanan\r\nSet-Cookie:a=1")).toBe(
      "/admin"
    );
  });

  it("mencegah redirect loop ke /admin/login", () => {
    expect(sanitizeAdminRedirectPath("/admin/login")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin/login?next=/admin")).toBe("/admin");
    expect(sanitizeAdminRedirectPath("/admin/login/reset")).toBe("/admin");
  });
});
