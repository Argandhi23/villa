/**
 * Memastikan path redirect pasca-login tetap berada di area `/admin` internal
 * dan tidak dapat dimanipulasi menjadi open redirect atau loop ke `/admin/login`.
 */
export function sanitizeAdminRedirectPath(
  rawPath: string | null | undefined
): string {
  if (!rawPath) {
    return "/admin";
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/admin")) {
    return "/admin";
  }

  // Tolak protocol-relative URL, backslash, atau karakter kontrol
  if (
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return "/admin";
  }

  // Pastikan segmen pertama benar-benar `/admin` (bukan `/admin-evil`)
  const afterPrefix = trimmed.slice("/admin".length);
  if (
    afterPrefix !== "" &&
    !afterPrefix.startsWith("/") &&
    !afterPrefix.startsWith("?")
  ) {
    return "/admin";
  }

  // Cegah loop kembali ke `/admin/login`
  if (
    trimmed === "/admin/login" ||
    trimmed.startsWith("/admin/login/") ||
    trimmed.startsWith("/admin/login?")
  ) {
    return "/admin";
  }

  return trimmed;
}
