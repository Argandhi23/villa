import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const SAMPLE_JWKS = {
  keys: [
    {
      kty: "EC",
      kid: "test-es256-kid",
      alg: "ES256",
      crv: "P-256",
      x: "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
      y: "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
    },
  ],
};

describe("verifySupabaseSessionClaims (ES256 JWKS cache)", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  beforeEach(() => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    }
  });

  it("caches JWKS in memory across calls and passes cached keys to getClaims()", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SAMPLE_JWKS,
    });
    vi.stubGlobal("fetch", fetchMock);

    const getClaims = vi.fn().mockResolvedValue({
      data: {
        claims: {
          sub: "user-123",
          email: "admin@villa.id",
        },
      },
      error: null,
    });

    const fakeSupabase = {
      auth: { getClaims },
    } as unknown as SupabaseClient<Database>;

    const { verifySupabaseSessionClaims } = await import(
      "@/lib/supabase/jwks"
    );

    const first = await verifySupabaseSessionClaims(fakeSupabase);
    const second = await verifySupabaseSessionClaims(fakeSupabase);

    expect(first).toEqual({ userId: "user-123", email: "admin@villa.id" });
    expect(second).toEqual({ userId: "user-123", email: "admin@villa.id" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getClaims).toHaveBeenCalledTimes(2);
    expect(getClaims).toHaveBeenNthCalledWith(1, undefined, {
      jwks: { keys: SAMPLE_JWKS.keys },
    });
    expect(getClaims).toHaveBeenNthCalledWith(2, undefined, {
      jwks: { keys: SAMPLE_JWKS.keys },
    });
  });

  it("falls back cleanly to getClaims(undefined, undefined) when JWKS endpoint fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);

    const getClaims = vi.fn().mockResolvedValue({
      data: {
        claims: {
          sub: "user-456",
          email: null,
        },
      },
      error: null,
    });

    const fakeSupabase = {
      auth: { getClaims },
    } as unknown as SupabaseClient<Database>;

    const { verifySupabaseSessionClaims } = await import(
      "@/lib/supabase/jwks"
    );

    const identity = await verifySupabaseSessionClaims(fakeSupabase);

    expect(identity).toEqual({ userId: "user-456", email: null });
    expect(getClaims).toHaveBeenCalledWith(undefined, undefined);
  });

  it("returns null when getClaims reports an error or missing sub claim", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => SAMPLE_JWKS,
      })
    );

    const fakeErrorClient = {
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: null,
          error: new Error("invalid jwt"),
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const fakeMissingSubClient = {
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: { claims: { sub: "" } },
          error: null,
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const { verifySupabaseSessionClaims } = await import(
      "@/lib/supabase/jwks"
    );

    expect(await verifySupabaseSessionClaims(fakeErrorClient)).toBeNull();
    expect(await verifySupabaseSessionClaims(fakeMissingSubClient)).toBeNull();
  });
});
