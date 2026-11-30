/**
 * Database types in the shape `supabase gen types typescript` produces.
 * Hand-written for phase 1 to match supabase/migrations; once the project exists,
 * regenerate with `pnpm --filter @flexa/db types` and keep this file generated.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Timestamps = { created_at: string; updated_at: string }

export type Database = {
  public: {
    Tables: {
      geo_cities: {
        Row: {
          id: number
          country_code: string
          admin1_code: string | null
          name: string
          ascii_name: string
          names: Json
          search_text: string
          latitude: number
          longitude: number
          population: number
          timezone: string | null
        } & Timestamps
        Insert: {
          id: number
          country_code: string
          admin1_code?: string | null
          name: string
          ascii_name: string
          names?: Json
          search_text: string
          latitude: number
          longitude: number
          population?: number
          timezone?: string | null
        } & Partial<Timestamps>
        Update: Partial<Database["public"]["Tables"]["geo_cities"]["Insert"]>
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          username: string | null
          display_name: string
          avatar_url: string | null
          country_code: string | null
          city_id: number | null
          friend_code: string
          last_seen_at: string | null
          activity: Database["public"]["Enums"]["presence_activity"] | null
        } & Timestamps
        Insert: {
          id: string
          username?: string | null
          display_name?: string
          avatar_url?: string | null
          country_code?: string | null
          city_id?: number | null
          friend_code?: string
          last_seen_at?: string | null
          activity?: Database["public"]["Enums"]["presence_activity"] | null
        } & Partial<Timestamps>
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "geo_cities"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          id: string
          telegram_id: number | null
          telegram_username: string | null
          locale: string
          goal: Database["public"]["Enums"]["goal"] | null
          fitness_level: Database["public"]["Enums"]["fitness_level"] | null
          birth_year: number | null
          units: Database["public"]["Enums"]["unit_system"]
          timezone: string | null
          bot_can_message: boolean
          notifications_enabled: boolean
          onboarded_at: string | null
        } & Timestamps
        Insert: {
          id: string
          telegram_id?: number | null
          telegram_username?: string | null
          locale?: string
          goal?: Database["public"]["Enums"]["goal"] | null
          fitness_level?: Database["public"]["Enums"]["fitness_level"] | null
          birth_year?: number | null
          units?: Database["public"]["Enums"]["unit_system"]
          timezone?: string | null
          bot_can_message?: boolean
          notifications_enabled?: boolean
          onboarded_at?: string | null
        } & Partial<Timestamps>
        Update: Partial<Database["public"]["Tables"]["profile_private"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "profile_private_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          id: string
          from_user: string
          to_user: string
          status: Database["public"]["Enums"]["friend_request_status"]
          responded_at: string | null
        } & Timestamps
        Insert: {
          id?: string
          from_user: string
          to_user: string
          status?: Database["public"]["Enums"]["friend_request_status"]
          responded_at?: string | null
        } & Partial<Timestamps>
        Update: Partial<Database["public"]["Tables"]["friend_requests"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "friend_requests_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: { user_a: string; user_b: string; level: number; xp: number } & Timestamps
        Insert: {
          user_a: string
          user_b: string
          level?: number
          xp?: number
        } & Partial<Timestamps>
        Update: Partial<Database["public"]["Tables"]["friendships"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "friendships_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: { blocker: string; blocked: string; created_at: string }
        Insert: { blocker: string; blocked: string; created_at?: string }
        Update: Partial<Database["public"]["Tables"]["user_blocks"]["Insert"]>
        Relationships: []
      }
      rate_limits: {
        Row: { key: string; window_start: string; hits: number }
        Insert: { key: string; window_start: string; hits?: number }
        Update: Partial<Database["public"]["Tables"]["rate_limits"]["Insert"]>
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      search_cities: {
        Args: { p_country: string; p_query: string; p_limit?: number }
        Returns: {
          id: number
          name: string
          names: Json
          admin1_code: string | null
          population: number
        }[]
      }
      complete_onboarding: { Args: Record<PropertyKey, never>; Returns: undefined }
      touch_presence: {
        Args: { p_activity?: Database["public"]["Enums"]["presence_activity"] }
        Returns: undefined
      }
      send_friend_request: { Args: { p_target: string }; Returns: FriendRequestResult }
      send_friend_request_by_username: {
        Args: { p_username: string }
        Returns: FriendRequestResult
      }
      send_friend_request_by_code: { Args: { p_code: string }; Returns: FriendRequestResult }
      respond_friend_request: {
        Args: { p_request: string; p_accept: boolean }
        Returns: "accepted" | "declined" | "not_found"
      }
      cancel_friend_request: { Args: { p_request: string }; Returns: "cancelled" | "not_found" }
      remove_friend: { Args: { p_friend: string }; Returns: "removed" | "not_found" }
      block_user: { Args: { p_user: string }; Returns: "blocked" | "self" | "not_found" }
      unblock_user: { Args: { p_user: string }; Returns: "unblocked" | "not_found" }
      profile_by_friend_code: {
        Args: { p_code: string }
        Returns: {
          id: string
          username: string | null
          display_name: string
          avatar_url: string | null
          country_code: string | null
        }[]
      }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      hit_rate_limit: {
        Args: { p_key: string; p_window_seconds: number; p_max: number }
        Returns: boolean
      }
    }
    Enums: {
      goal: "lose_fat" | "get_stronger" | "endurance" | "stay_healthy"
      fitness_level: "beginner" | "intermediate" | "advanced"
      unit_system: "metric" | "imperial"
      presence_activity: "online" | "training" | "in_match"
      friend_request_status: "pending" | "accepted" | "declined" | "cancelled"
    }
    CompositeTypes: { [_ in never]: never }
  }
}

export type FriendRequestResult =
  | "sent"
  | "accepted"
  | "already_friends"
  | "already_requested"
  | "not_found"
  | "self"
  | "blocked"
  | "limit"

type PublicSchema = Database["public"]
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
