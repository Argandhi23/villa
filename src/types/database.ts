export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string
          full_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          user_id?: string
        }
        Relationships: []
      }
      blocked_dates: {
        Row: {
          blocked_range: unknown
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          reason: string
          room_id: string | null
          room_unit_id: string | null
          start_date: string
        }
        ComputedFields: never
        Insert: {
          blocked_range?: never
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          reason: string
          room_id?: string | null
          room_unit_id?: string | null
          start_date: string
        }
        Update: {
          blocked_range?: never
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          reason?: string
          room_id?: string | null
          room_unit_id?: string | null
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_dates_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_dates_room_unit_id_fkey"
            columns: ["room_unit_id"]
            isOneToOne: false
            referencedRelation: "room_units"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          admin_notes: string | null
          booking_code: string
          cancellation_reason: string | null
          cancelled_at: string | null
          check_in: string
          check_out: string
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          customer_id: string
          discount_amount: number
          discount_reason: string | null
          dp_amount: number
          dp_percentage_snapshot: number
          extra_charge_amount: number
          extra_charge_note: string | null
          guest_count: number
          guest_email: string | null
          guest_name: string
          guest_whatsapp: string
          hold_expires_at: string | null
          id: string
          nights_count: number
          price_breakdown: NonNullable<Json>
          requester_ip_hash: string | null
          room_id: string
          room_name_snapshot: string
          room_unit_id: string
          room_unit_label_snapshot: string
          source: string
          special_requests: string | null
          status: Database["public"]["Enums"]["booking_status"]
          stay_range: unknown
          subtotal_amount: number
          total_amount: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          booking_code: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          check_in: string
          check_out: string
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          customer_id: string
          discount_amount?: number
          discount_reason?: string | null
          dp_amount: number
          dp_percentage_snapshot: number
          extra_charge_amount?: number
          extra_charge_note?: string | null
          guest_count: number
          guest_email?: string | null
          guest_name: string
          guest_whatsapp: string
          hold_expires_at?: string | null
          id?: string
          nights_count: number
          price_breakdown?: NonNullable<Json>
          requester_ip_hash?: string | null
          room_id: string
          room_name_snapshot?: string
          room_unit_id: string
          room_unit_label_snapshot?: string
          source?: string
          special_requests?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          stay_range?: never
          subtotal_amount: number
          total_amount?: never
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          booking_code?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          check_in?: string
          check_out?: string
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          customer_id?: string
          discount_amount?: number
          discount_reason?: string | null
          dp_amount?: number
          dp_percentage_snapshot?: number
          extra_charge_amount?: number
          extra_charge_note?: string | null
          guest_count?: number
          guest_email?: string | null
          guest_name?: string
          guest_whatsapp?: string
          hold_expires_at?: string | null
          id?: string
          nights_count?: number
          price_breakdown?: NonNullable<Json>
          requester_ip_hash?: string | null
          room_id?: string
          room_name_snapshot?: string
          room_unit_id?: string
          room_unit_label_snapshot?: string
          source?: string
          special_requests?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          stay_range?: never
          subtotal_amount?: number
          total_amount?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_room_unit_id_fkey"
            columns: ["room_unit_id"]
            isOneToOne: false
            referencedRelation: "room_units"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          internal_notes: string | null
          updated_at: string
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          internal_notes?: string | null
          updated_at?: string
          whatsapp_number: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          internal_notes?: string | null
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          admin_notes: string | null
          amount: number
          booking_id: string
          created_at: string
          id: string
          payment_date: string
          payment_method: string
          payment_type: Database["public"]["Enums"]["payment_type"]
          proof_path: string | null
          rejection_reason: string | null
          sender_note: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount: number
          booking_id: string
          created_at?: string
          id?: string
          payment_date?: string
          payment_method?: string
          payment_type: Database["public"]["Enums"]["payment_type"]
          proof_path?: string | null
          rejection_reason?: string | null
          sender_note?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          booking_id?: string
          created_at?: string
          id?: string
          payment_date?: string
          payment_method?: string
          payment_type?: Database["public"]["Enums"]["payment_type"]
          proof_path?: string | null
          rejection_reason?: string | null
          sender_note?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_events: {
        Row: {
          action_key: string
          actor_hash: string
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action_key: string
          actor_hash: string
          created_at?: string
          id?: never
        }
        Update: {
          action_key?: string
          actor_hash?: string
          created_at?: string
          id?: never
        }
        Relationships: []
      }
      room_units: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          room_id: string
          sort_order: number
          unit_label: string
          unit_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          room_id: string
          sort_order?: number
          unit_label: string
          unit_number: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          room_id?: string
          sort_order?: number
          unit_label?: string
          unit_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_units_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          bed_type: string
          created_at: string
          description: string
          facilities: string[]
          highlights: string[]
          id: string
          is_active: boolean
          max_guests: number
          name: string
          short_description: string
          slug: string
          sort_order: number
          updated_at: string
          weekday_price: number
          weekend_price: number
        }
        ComputedFields: never
        Insert: {
          bed_type?: string
          created_at?: string
          description: string
          facilities?: string[]
          highlights?: string[]
          id?: string
          is_active?: boolean
          max_guests?: number
          name: string
          short_description: string
          slug: string
          sort_order?: number
          updated_at?: string
          weekday_price: number
          weekend_price: number
        }
        Update: {
          bed_type?: string
          created_at?: string
          description?: string
          facilities?: string[]
          highlights?: string[]
          id?: string
          is_active?: boolean
          max_guests?: number
          name?: string
          short_description?: string
          slug?: string
          sort_order?: number
          updated_at?: string
          weekday_price?: number
          weekend_price?: number
        }
        Relationships: []
      }
      special_rates: {
        Row: {
          created_at: string
          id: string
          label: string
          nightly_price: number
          rate_date: string
          room_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          nightly_price: number
          rate_date: string
          room_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          nightly_price?: number
          rate_date?: string
          room_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "special_rates_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_facilities: {
        Row: {
          created_at: string
          description: string | null
          icon_name: string
          id: string
          is_active: boolean
          is_featured: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon_name?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon_name?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      villa_gallery: {
        Row: {
          alt_text: string
          caption: string | null
          category: Database["public"]["Enums"]["gallery_category"]
          created_at: string
          id: string
          is_cover: boolean
          room_id: string | null
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          caption?: string | null
          category?: Database["public"]["Enums"]["gallery_category"]
          created_at?: string
          id?: string
          is_cover?: boolean
          room_id?: string | null
          sort_order?: number
          storage_path: string
        }
        Update: {
          alt_text?: string
          caption?: string | null
          category?: Database["public"]["Enums"]["gallery_category"]
          created_at?: string
          id?: string
          is_cover?: boolean
          room_id?: string | null
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "villa_gallery_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_settings: {
        Row: {
          address: string
          bank_account_holder: string
          bank_account_number: string
          bank_name: string
          bathrooms: number
          bedrooms: number
          booking_policy: string
          cancellation_policy: string
          check_in_time: string
          check_out_time: string
          contact_email: string | null
          dp_percentage: number
          full_description: string
          hold_hours: number
          id: number
          instagram_handle: string | null
          maps_url: string | null
          max_guests: number
          max_nights_online: number
          name: string
          payment_notes: string | null
          short_description: string
          tagline: string
          timezone: string
          updated_at: string
          weekday_price: number
          weekend_nights: number[]
          weekend_price: number
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          address: string
          bank_account_holder: string
          bank_account_number: string
          bank_name: string
          bathrooms: number
          bedrooms: number
          booking_policy: string
          cancellation_policy: string
          check_in_time?: string
          check_out_time?: string
          contact_email?: string | null
          dp_percentage?: number
          full_description: string
          hold_hours?: number
          id?: number
          instagram_handle?: string | null
          maps_url?: string | null
          max_guests: number
          max_nights_online?: number
          name: string
          payment_notes?: string | null
          short_description: string
          tagline: string
          timezone?: string
          updated_at?: string
          weekday_price: number
          weekend_nights?: number[]
          weekend_price: number
          whatsapp_number: string
        }
        Update: {
          address?: string
          bank_account_holder?: string
          bank_account_number?: string
          bank_name?: string
          bathrooms?: number
          bedrooms?: number
          booking_policy?: string
          cancellation_policy?: string
          check_in_time?: string
          check_out_time?: string
          contact_email?: string | null
          dp_percentage?: number
          full_description?: string
          hold_hours?: number
          id?: number
          instagram_handle?: string | null
          maps_url?: string | null
          max_guests?: number
          max_nights_online?: number
          name?: string
          payment_notes?: string | null
          short_description?: string
          tagline?: string
          timezone?: string
          updated_at?: string
          weekday_price?: number
          weekend_nights?: number[]
          weekend_price?: number
          whatsapp_number?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_admin_booking: {
        Args: {
          p_admin_notes?: string
          p_check_in: string
          p_check_out: string
          p_discount_amount?: number
          p_discount_reason?: string
          p_extra_charge_amount?: number
          p_extra_charge_note?: string
          p_guest_count?: number
          p_guest_email?: string
          p_guest_name: string
          p_guest_whatsapp: string
          p_initial_payment_amount?: number
          p_initial_payment_date?: string
          p_initial_payment_method?: string
          p_initial_payment_type?: Database["public"]["Enums"]["payment_type"]
          p_initial_status?: Database["public"]["Enums"]["booking_status"]
          p_room_id?: string
          p_room_unit_id?: string
          p_special_requests?: string
        }
        Returns: {
          booking_code: string
          check_in: string
          check_out: string
          customer_id: string
          discount_amount: number
          dp_amount: number
          dp_percentage_snapshot: number
          extra_charge_amount: number
          hold_expires_at: string
          id: string
          initial_payment_id: string
          nights_count: number
          room_id: string
          room_name_snapshot: string
          room_unit_id: string
          room_unit_label_snapshot: string
          status: Database["public"]["Enums"]["booking_status"]
          subtotal_amount: number
          total_amount: number
        }[]
      }
      create_blocked_date: {
        Args: {
          p_end_date: string
          p_reason: string
          p_room_id?: string
          p_room_unit_id?: string
          p_start_date: string
        }
        Returns: {
          created_at: string
          created_by: string
          end_date: string
          id: string
          reason: string
          room_id: string
          room_unit_id: string
          start_date: string
        }[]
      }
      create_guest_booking: {
        Args: {
          p_check_in: string
          p_check_out: string
          p_guest_count?: number
          p_guest_email?: string
          p_guest_name: string
          p_guest_whatsapp: string
          p_requester_ip_hash?: string
          p_room_id?: string
          p_special_requests?: string
        }
        Returns: {
          booking_code: string
          check_in: string
          check_out: string
          created_at: string
          customer_id: string
          discount_amount: number
          dp_amount: number
          dp_percentage_snapshot: number
          extra_charge_amount: number
          guest_count: number
          hold_expires_at: string
          id: string
          nights_count: number
          price_breakdown: Json
          room_id: string
          room_name_snapshot: string
          room_unit_id: string
          room_unit_label_snapshot: string
          status: Database["public"]["Enums"]["booking_status"]
          subtotal_amount: number
          total_amount: number
        }[]
      }
      get_admin_dashboard_kpis: {
        Args: {
          p_month_end: string
          p_month_start: string
          p_today: string
          p_today_start: string
          p_tomorrow_start: string
        }
        Returns: {
          cumulative_verified_revenue: number
          monthly_verified_revenue: number
          today_new_bookings_count: number
          total_bookings_all_time: number
          total_bookings_month: number
          upcoming_reservations_count: number
          waiting_payment_or_confirmation_count: number
        }[]
      }
      get_all_rooms_public_availability: {
        Args: { p_from: string; p_to: string }
        Returns: {
          reason_type: string
          room_id: string
          unavailable_date: string
        }[]
      }
      get_financial_report: {
        Args: { p_end: string; p_start: string }
        Returns: {
          booking_count: number
          gross_booking_value: number
          occupancy_rate: number
          occupied_nights: number
          outstanding_balance: number
          period_end: string
          period_start: string
          total_period_nights: number
          verified_cash_received: number
          verified_inflow: number
          verified_refund: number
        }[]
      }
      get_public_availability: {
        Args: { p_from: string; p_room_id?: string; p_to: string }
        Returns: {
          reason_type: string
          unavailable_date: string
        }[]
      }
      record_guest_payment_proof: {
        Args: {
          p_amount: number
          p_booking_code: string
          p_guest_whatsapp: string
          p_payment_method?: string
          p_payment_type: Database["public"]["Enums"]["payment_type"]
          p_proof_path: string
          p_requester_ip_hash?: string
          p_sender_note?: string
        }
        Returns: {
          amount: number
          booking_code: string
          booking_id: string
          booking_status: Database["public"]["Enums"]["booking_status"]
          hold_expires_at: string
          payment_id: string
          payment_status: Database["public"]["Enums"]["payment_status"]
          proof_path: string
        }[]
      }
      reject_payment: {
        Args: { p_payment_id: string; p_rejection_reason: string }
        Returns: {
          booking_id: string
          booking_status: Database["public"]["Enums"]["booking_status"]
          hold_expires_at: string
          payment_id: string
          payment_status: Database["public"]["Enums"]["payment_status"]
        }[]
      }
      reschedule_booking: {
        Args: {
          p_booking_id: string
          p_new_check_in: string
          p_new_check_out: string
          p_new_room_id?: string
          p_new_room_unit_id?: string
          p_reason?: string
          p_recalculate_price?: boolean
        }
        Returns: {
          booking_code: string
          booking_id: string
          check_in: string
          check_out: string
          discount_amount: number
          dp_amount: number
          extra_charge_amount: number
          net_paid_amount: number
          nights_count: number
          overpaid_amount: number
          remaining_amount: number
          room_id: string
          room_name_snapshot: string
          room_unit_id: string
          room_unit_label_snapshot: string
          subtotal_amount: number
          total_amount: number
        }[]
      }
      verify_payment: {
        Args: {
          p_admin_notes?: string
          p_payment_id: string
          p_payment_method?: string
          p_verified_amount?: number
        }
        Returns: {
          booking_id: string
          booking_status: Database["public"]["Enums"]["booking_status"]
          net_paid_amount: number
          overpaid_amount: number
          payment_id: string
          payment_status: Database["public"]["Enums"]["payment_status"]
          remaining_amount: number
          verified_amount: number
        }[]
      }
    }
    Enums: {
      booking_status:
        | "awaiting_payment"
        | "awaiting_confirmation"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "expired"
      gallery_category:
        | "exterior"
        | "living_room"
        | "bedroom"
        | "pool"
        | "kitchen"
        | "bathroom"
        | "other"
      payment_status: "pending_verification" | "verified" | "rejected"
      payment_type: "dp" | "pelunasan" | "tambahan" | "refund"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      booking_status: [
        "awaiting_payment",
        "awaiting_confirmation",
        "confirmed",
        "completed",
        "cancelled",
        "expired",
      ],
      gallery_category: [
        "exterior",
        "living_room",
        "bedroom",
        "pool",
        "kitchen",
        "bathroom",
        "other",
      ],
      payment_status: ["pending_verification", "verified", "rejected"],
      payment_type: ["dp", "pelunasan", "tambahan", "refund"],
    },
  },
} as const
