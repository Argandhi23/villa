import type { Database } from "@/types/database";

export const VILLA_CACHE_TAGS = {
  settings: "villa-settings",
  facilities: "villa-facilities",
  gallery: "villa-gallery",
} as const;

export type GalleryCategory = Database["public"]["Enums"]["gallery_category"];

export type GalleryFilterValue = "all" | GalleryCategory;

export interface PublicVillaSettings {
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
  whatsapp_number: string;
  contact_email: string | null;
  instagram_handle: string | null;
  booking_policy: string;
  cancellation_policy: string;
}

export interface PublicVillaFacility {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  is_featured: boolean;
  sort_order: number;
}

export interface PublicVillaGalleryItem {
  id: string;
  storage_path: string;
  public_url: string;
  category: GalleryCategory;
  caption: string | null;
  alt_text: string;
  is_cover: boolean;
  sort_order: number;
}

export interface PublicVillaStorefrontData {
  settings: PublicVillaSettings | null;
  facilities: PublicVillaFacility[];
  gallery: PublicVillaGalleryItem[];
}

export interface GalleryCategoryTab {
  value: GalleryFilterValue;
  label: string;
  count: number;
}
