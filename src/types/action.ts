export type ActionErrorCode =
  | "VALIDATION_ERROR"
  | "DATE_CONFLICT"
  | "RATE_LIMITED"
  | "ACTIVE_HOLD_EXISTS"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "UPLOAD_ERROR"
  | "INTERNAL_ERROR";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: ActionErrorCode;
      message: string;
      fieldErrors?: Record<string, string[]>;
    };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionErr(
  code: ActionErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<never> {
  return fieldErrors
    ? { ok: false, code, message, fieldErrors }
    : { ok: false, code, message };
}

export type BookingStatus =
  | "awaiting_payment"
  | "awaiting_confirmation"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "expired";

export type PaymentType = "dp" | "pelunasan" | "tambahan" | "refund";

export type PaymentStatus = "pending_verification" | "verified" | "rejected";

export type GalleryCategory =
  | "exterior"
  | "living_room"
  | "bedroom"
  | "pool"
  | "kitchen"
  | "bathroom"
  | "other";

export type RateType = "weekday" | "weekend" | "special";

export interface NightlyPriceBreakdownItem {
  date: string;
  rate_type: RateType;
  label: string;
  price: number;
}
