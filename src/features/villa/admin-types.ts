import type { FacilityIconKey } from "@/features/villa/facility-icon";
import type { GalleryCategory } from "@/features/villa/types";

export type AdminSettingsTab =
  | "identitas"
  | "kamar"
  | "tarif"
  | "fasilitas"
  | "galeri"
  | "kontak";

export interface AdminVillaRoomUnit {
  id: string;
  room_id: string;
  unit_number: string;
  unit_label: string;
  sort_order: number;
  is_active: boolean;
}

export interface AdminVillaRoom {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  weekday_price: number;
  weekend_price: number;
  max_guests: number;
  bed_type: string;
  highlights: string[];
  facilities: string[];
  units: AdminVillaRoomUnit[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminVillaSettings {
  id: number;
  name: string;
  tagline: string;
  short_description: string;
  full_description: string;
  address: string;
  maps_url: string | null;
  max_guests: number;
  bedrooms: number;
  bathrooms: number;
  check_in_time: string;
  check_out_time: string;
  timezone: string;
  weekday_price: number;
  weekend_price: number;
  weekend_nights: number[];
  dp_percentage: number;
  hold_hours: number;
  max_nights_online: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  payment_notes: string | null;
  whatsapp_number: string;
  contact_email: string | null;
  instagram_handle: string | null;
  booking_policy: string;
  cancellation_policy: string;
  updated_at: string;
}

export interface AdminVillaFacility {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  is_featured: boolean;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminVillaGalleryItem {
  id: string;
  storage_path: string;
  public_url: string;
  category: GalleryCategory;
  caption: string | null;
  alt_text: string;
  is_cover: boolean;
  sort_order: number;
  room_id: string | null;
  created_at: string;
}

export interface AdminVillaSettingsPageData {
  settings: AdminVillaSettings | null;
  rooms: AdminVillaRoom[];
  facilities: AdminVillaFacility[];
  gallery: AdminVillaGalleryItem[];
}

export interface FacilityIconOption {
  key: FacilityIconKey;
  label: string;
}

export interface WeekdayOption {
  dayIndex: number;
  shortLabel: string;
  fullLabel: string;
}
