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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_deletions: {
        Row: {
          created_at: string
          deleted_by: string
          deleted_by_user_id: string | null
          deleted_user_id: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          premium_expires_at: string | null
          premium_plan: string | null
          was_premium: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_by?: string
          deleted_by_user_id?: string | null
          deleted_user_id: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          premium_expires_at?: string | null
          premium_plan?: string | null
          was_premium?: boolean
        }
        Update: {
          created_at?: string
          deleted_by?: string
          deleted_by_user_id?: string | null
          deleted_user_id?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          premium_expires_at?: string | null
          premium_plan?: string | null
          was_premium?: boolean
        }
        Relationships: []
      }
      admin_pin_sessions: {
        Row: {
          created_at: string
          expires_at: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          id: number
          pin_hash: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          pin_hash: string
        }
        Update: {
          id?: number
          pin_hash?: string
        }
        Relationships: []
      }
      canceled_subscriptions: {
        Row: {
          canceled_at: string
          created_at: string
          email: string
          id: string
          name: string | null
          notes: string | null
          plan: string | null
          previous_expires_at: string | null
          source: string
          stripe_customer_id: string | null
          stripe_event_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          canceled_at?: string
          created_at?: string
          email: string
          id?: string
          name?: string | null
          notes?: string | null
          plan?: string | null
          previous_expires_at?: string | null
          source?: string
          stripe_customer_id?: string | null
          stripe_event_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          canceled_at?: string
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          notes?: string | null
          plan?: string | null
          previous_expires_at?: string | null
          source?: string
          stripe_customer_id?: string | null
          stripe_event_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          chat_id: string
          created_at: string
          id: string
          message: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          created_at?: string
          id?: string
          message: string
          sender_role?: string
        }
        Update: {
          chat_id?: string
          created_at?: string
          id?: string
          message?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "support_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      content_clicks: {
        Row: {
          clicked_at: string
          content_id: string
          episode_id: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          content_id: string
          episode_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          clicked_at?: string
          content_id?: string
          episode_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_clicks_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      content_comments: {
        Row: {
          author_name: string
          body: string
          content_id: string
          created_at: string
          id: string
          parent_id: string | null
          supporter_verified: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body: string
          content_id: string
          created_at?: string
          id?: string
          parent_id?: string | null
          supporter_verified?: boolean
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          content_id?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          supporter_verified?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "content_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      contents: {
        Row: {
          banner_url: string | null
          cast_members: NonNullable<Json>
          created_at: string
          id: string
          is_archived: boolean
          is_premium: boolean
          links: NonNullable<Json>
          player_url: string | null
          position: number
          preview_video_url: string | null
          section: string
          supporter_player_enabled: boolean
          synopsis: string | null
          tag: string
          title: string
          type: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          cast_members?: NonNullable<Json>
          created_at?: string
          id?: string
          is_archived?: boolean
          is_premium?: boolean
          links?: NonNullable<Json>
          player_url?: string | null
          position?: number
          preview_video_url?: string | null
          section?: string
          supporter_player_enabled?: boolean
          synopsis?: string | null
          tag?: string
          title?: string
          type?: string
          updated_at?: string
          year?: number
        }
        Update: {
          banner_url?: string | null
          cast_members?: NonNullable<Json>
          created_at?: string
          id?: string
          is_archived?: boolean
          is_premium?: boolean
          links?: NonNullable<Json>
          player_url?: string | null
          position?: number
          preview_video_url?: string | null
          section?: string
          supporter_player_enabled?: boolean
          synopsis?: string | null
          tag?: string
          title?: string
          type?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      direct_message_hides: {
        Row: {
          hidden_at: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string
          message_id: string
          user_id: string
        }
        Update: {
          hidden_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_message_hides_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_message_reads: {
        Row: {
          message_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          message_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          media_name: string | null
          media_type: string | null
          media_url: string | null
          notification_link: string | null
          notification_title: string | null
          recipient_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          media_name?: string | null
          media_type?: string | null
          media_url?: string | null
          notification_link?: string | null
          notification_title?: string | null
          recipient_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          media_name?: string | null
          media_type?: string | null
          media_url?: string | null
          notification_link?: string | null
          notification_title?: string | null
          recipient_id?: string | null
          sender_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      episodes: {
        Row: {
          content_id: string
          created_at: string
          episode_number: number
          id: string
          is_premium: boolean
          links: NonNullable<Json>
          player_url: string | null
          season: number
          title: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          episode_number?: number
          id?: string
          is_premium?: boolean
          links?: NonNullable<Json>
          player_url?: string | null
          season?: number
          title?: string
        }
        Update: {
          content_id?: string
          created_at?: string
          episode_number?: number
          id?: string
          is_premium?: boolean
          links?: NonNullable<Json>
          player_url?: string | null
          season?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "episodes_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_episodes: {
        Row: {
          content_id: string | null
          created_at: string
          episode_id: string | null
          id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string
          episode_id?: string | null
          id?: string
          position?: number
        }
        Update: {
          content_id?: string | null
          created_at?: string
          episode_id?: string | null
          id?: string
          position?: number
        }
        Relationships: []
      }
      genres: {
        Row: {
          id: string
          nome_pt: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          nome_pt: string
        }
        Update: {
          id?: string
          nome_pt?: string
        }
        Relationships: []
      }
      partnership_requests: {
        Row: {
          created_at: string
          email: string
          honeypot: string
          id: string
          kind: string
          link: string | null
          message: string
          name: string
          notified_at: string | null
          notify_token: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          honeypot?: string
          id?: string
          kind: string
          link?: string | null
          message: string
          name: string
          notified_at?: string | null
          notify_token?: string
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          honeypot?: string
          id?: string
          kind?: string
          link?: string | null
          message?: string
          name?: string
          notified_at?: string | null
          notify_token?: string
          status?: string
        }
        Relationships: []
      }
      paywall_customizations: {
        Row: {
          content_id: string
          created_at: string
          custom_text: string | null
          id: string
          languages: NonNullable<Json>
          testimonials: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          custom_text?: string | null
          id?: string
          languages?: NonNullable<Json>
          testimonials?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          content_id?: string
          created_at?: string
          custom_text?: string | null
          id?: string
          languages?: NonNullable<Json>
          testimonials?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "paywall_customizations_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_supporters: {
        Row: {
          claimed_at: string | null
          created_at: string
          email: string
          id: string
          plan: string
          premium_expires_at: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          email: string
          id?: string
          plan: string
          premium_expires_at: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          plan?: string
          premium_expires_at?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      people: {
        Row: {
          foto_autor: string | null
          foto_fonte: string | null
          foto_licenca: string | null
          foto_url: string | null
          id: string
          nome: string
          nome_normalizado: string | null
          tvmaze_id: number | null
          wikidata_id: string | null
        }
        ComputedFields: never
        Insert: {
          foto_autor?: string | null
          foto_fonte?: string | null
          foto_licenca?: string | null
          foto_url?: string | null
          id?: string
          nome: string
          nome_normalizado?: never
          tvmaze_id?: number | null
          wikidata_id?: string | null
        }
        Update: {
          foto_autor?: string | null
          foto_fonte?: string | null
          foto_licenca?: string | null
          foto_url?: string | null
          id?: string
          nome?: string
          nome_normalizado?: never
          tvmaze_id?: number | null
          wikidata_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          is_premium: boolean
          last_name: string | null
          premium_expires_at: string | null
          premium_plan: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          is_premium?: boolean
          last_name?: string | null
          premium_expires_at?: string | null
          premium_plan?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          is_premium?: boolean
          last_name?: string | null
          premium_expires_at?: string | null
          premium_plan?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_events: {
        Row: {
          amount_cents: number | null
          created_at: string
          currency: string | null
          email: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          ref_code: string
          user_id: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string
          currency?: string | null
          email?: string | null
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          ref_code: string
          user_id?: string | null
          visitor_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          currency?: string | null
          email?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          ref_code?: string
          user_id?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      site_notes: {
        Row: {
          body: string
          color: string
          created_at: string
          id: string
          is_active: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string
        }
        Update: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_links: {
        Row: {
          created_at: string
          href: string
          icon: string
          id: string
          is_active: boolean
          label: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          href: string
          icon?: string
          id?: string
          is_active?: boolean
          label: string
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          href?: string
          icon?: string
          id?: string
          is_active?: boolean
          label?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      subtitle_requests: {
        Row: {
          created_at: string
          done: boolean
          email: string
          id: string
          language: string
          title_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          email: string
          id?: string
          language: string
          title_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          email?: string
          id?: string
          language?: string
          title_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtitle_requests_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      support_chats: {
        Row: {
          client_token: string
          created_at: string
          id: string
          status: string
          updated_at: string
          user_email: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          client_token?: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_email: string
          user_name: string
        }
        Update: {
          client_token?: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_email?: string
          user_name?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      supporter_events: {
        Row: {
          content_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          source: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          source?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          source?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      title_cast: {
        Row: {
          ordem: number
          person_id: string
          personagem: string | null
          title_id: string
        }
        ComputedFields: never
        Insert: {
          ordem?: number
          person_id: string
          personagem?: string | null
          title_id: string
        }
        Update: {
          ordem?: number
          person_id?: string
          personagem?: string | null
          title_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "title_cast_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "title_cast_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      title_genres: {
        Row: {
          genre_id: string
          principal: boolean
          title_id: string
        }
        ComputedFields: never
        Insert: {
          genre_id: string
          principal?: boolean
          title_id: string
        }
        Update: {
          genre_id?: string
          principal?: boolean
          title_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "title_genres_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "genres"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "title_genres_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
      title_requests: {
        Row: {
          added_notified_at: string | null
          admin_hidden: boolean
          admin_reply: string | null
          country: string | null
          created_at: string
          email: string
          genre: string | null
          id: string
          note: string | null
          requester_name: string | null
          status: string
          title_name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_notified_at?: string | null
          admin_hidden?: boolean
          admin_reply?: string | null
          country?: string | null
          created_at?: string
          email: string
          genre?: string | null
          id?: string
          note?: string | null
          requester_name?: string | null
          status?: string
          title_name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          added_notified_at?: string | null
          admin_hidden?: boolean
          admin_reply?: string | null
          country?: string | null
          created_at?: string
          email?: string
          genre?: string | null
          id?: string
          note?: string | null
          requester_name?: string | null
          status?: string
          title_name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      watch_progress: {
        Row: {
          content_id: string
          created_at: string
          episode_id: string | null
          episode_number: number | null
          id: string
          season: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          episode_id?: string | null
          episode_number?: number | null
          id?: string
          season?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          episode_id?: string | null
          episode_number?: number | null
          id?: string
          season?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_progress_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      watchlist: {
        Row: {
          content_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_contents: {
        Args: { _ids: string[] }
        Returns: {
          banner_url: string
          id: string
          is_premium: boolean
          links: Json
          player_url: string
          position: number
          section: string
          synopsis: string
          tag: string
          title: string
          type: string
          year: number
        }[]
      }
      admin_get_contents_v2: {
        Args: { _ids: string[] }
        Returns: {
          banner_url: string
          id: string
          is_premium: boolean
          links: Json
          player_url: string
          position: number
          section: string
          synopsis: string
          tag: string
          title: string
          type: string
          year: number
        }[]
      }
      admin_get_episodes: {
        Args: { _content_id: string }
        Returns: {
          content_id: string
          created_at: string
          episode_number: number
          id: string
          is_premium: boolean
          links: Json
          player_url: string
          season: number
          title: string
        }[]
      }
      admin_grant_supporter_by_email: {
        Args: { _email: string; _expires_at?: string; _plan?: string }
        Returns: Json
      }
      admin_pin_verified: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_revoke_supporter_by_email: {
        Args: { _email: string }
        Returns: Json
      }
      admin_save_title_metadata: {
        Args: {
          _cast?: Json
          _genres?: Json
          _replace?: boolean
          _synopsis?: string
          _title_id: string
        }
        Returns: Json
      }
      admin_send_direct_message: {
        Args: {
          _body: string
          _notification_link?: string
          _notification_title?: string
          _user_id: string
        }
        Returns: string
      }
      admin_set_profile_premium: {
        Args: {
          _is_premium: boolean
          _premium_expires_at?: string
          _premium_plan?: string
          _profile_id: string
        }
        Returns: {
          created_at: string
          email: string
          first_name: string
          id: string
          is_premium: boolean
          last_name: string
          premium_expires_at: string
          premium_plan: string
          user_id: string
        }[]
      }
      claim_supporter_for_current_user: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      count_unread_direct_messages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      current_user_can_play_premium: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      get_active_supporter_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_comment_like_counts: {
        Args: { _comment_ids: string[] }
        Returns: {
          comment_id: string
          likes: number
        }[]
      }
      get_content_links: { Args: { _content_id: string }; Returns: Json }
      get_content_player_url: { Args: { _content_id: string }; Returns: string }
      get_episode_links: { Args: { _episode_id: string }; Returns: Json }
      get_episode_player_url: { Args: { _episode_id: string }; Returns: string }
      get_supporter_user_ids: {
        Args: { _user_ids: string[] }
        Returns: {
          user_id: string
        }[]
      }
      get_top_content_ids: {
        Args: { _limit?: number }
        Returns: {
          clicks: number
          content_id: string
          rank: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_public_title_requests: {
        Args: { _limit?: number }
        Returns: {
          admin_reply: string
          country: string
          created_at: string
          display_name: string
          genre: string
          id: string
          note: string
          status: string
          title_name: string
        }[]
      }
      list_support_chat_messages: {
        Args: { _chat_id: string; _token: string }
        Returns: {
          chat_id: string
          created_at: string
          id: string
          message: string
          sender_role: string
        }[]
      }
      log_supporter_event: {
        Args: {
          _content_id?: string
          _event_type: string
          _metadata?: Json
          _source: string
        }
        Returns: undefined
      }
      send_support_chat_message: {
        Args: { _chat_id: string; _message: string; _token: string }
        Returns: string
      }
      start_support_chat: {
        Args: { _email: string; _name: string }
        Returns: Json
      }
      submit_partnership_request: {
        Args: {
          p_email: string
          p_honeypot: string
          p_kind: string
          p_link: string
          p_message: string
          p_name: string
        }
        Returns: string
      }
      system_notification_sender: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      verify_admin_pin: { Args: { _pin: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
