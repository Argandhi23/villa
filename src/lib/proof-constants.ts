export const MAX_PROOF_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PROOF_UPLOADS_PER_BOOKING = 5;

export type AllowedProofMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export type AllowedProofExtension = "jpg" | "png" | "webp" | "pdf";
