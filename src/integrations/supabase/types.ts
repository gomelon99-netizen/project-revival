export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      ai_agent_settings: {
        Row: {
          assignment: NonNullable<Json>;
          assignment_cursor: number;
          created_at: string;
          escalation: NonNullable<Json>;
          follow_up: NonNullable<Json>;
          greeting: NonNullable<Json>;
          knowledge: NonNullable<Json>;
          mode: string;
          permissions: NonNullable<Json>;
          personality: NonNullable<Json>;
          updated_at: string;
          user_id: string;
          working_hours: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          assignment?: NonNullable<Json>;
          assignment_cursor?: number;
          created_at?: string;
          escalation?: NonNullable<Json>;
          follow_up?: NonNullable<Json>;
          greeting?: NonNullable<Json>;
          knowledge?: NonNullable<Json>;
          mode?: string;
          permissions?: NonNullable<Json>;
          personality?: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
          working_hours?: NonNullable<Json>;
        };
        Update: {
          assignment?: NonNullable<Json>;
          assignment_cursor?: number;
          created_at?: string;
          escalation?: NonNullable<Json>;
          follow_up?: NonNullable<Json>;
          greeting?: NonNullable<Json>;
          knowledge?: NonNullable<Json>;
          mode?: string;
          permissions?: NonNullable<Json>;
          personality?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          working_hours?: NonNullable<Json>;
        };
        Relationships: [];
      };
      ai_replies: {
        Row: {
          action: string | null;
          conversation_id: string;
          created_at: string;
          detail: string | null;
          follow_up_at: string | null;
          follow_up_required: boolean;
          id: string;
          kind: string;
          message_id: string | null;
          mode: string;
          owner_nudge: string | null;
          reply_text: string | null;
          sentiment: string | null;
          status: string;
          updated_at: string;
          user_id: string;
          whatsapp_message_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action?: string | null;
          conversation_id: string;
          created_at?: string;
          detail?: string | null;
          follow_up_at?: string | null;
          follow_up_required?: boolean;
          id?: string;
          kind?: string;
          message_id?: string | null;
          mode?: string;
          owner_nudge?: string | null;
          reply_text?: string | null;
          sentiment?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
          whatsapp_message_id?: string | null;
        };
        Update: {
          action?: string | null;
          conversation_id?: string;
          created_at?: string;
          detail?: string | null;
          follow_up_at?: string | null;
          follow_up_required?: boolean;
          id?: string;
          kind?: string;
          message_id?: string | null;
          mode?: string;
          owner_nudge?: string | null;
          reply_text?: string | null;
          sentiment?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
          whatsapp_message_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_replies_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_replies_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          ai_instructions: string | null;
          ai_summary: string | null;
          ai_summary_at: string | null;
          assigned_to: string | null;
          contact_name: string | null;
          created_at: string;
          handling: string;
          id: string;
          last_message: string | null;
          last_message_at: string | null;
          profile_picture_url: string | null;
          resolved_at: string | null;
          sentiment: string | null;
          session_id: string;
          unread_count: number;
          user_id: string;
          whatsapp_jid: string;
        };
        ComputedFields: never;
        Insert: {
          ai_instructions?: string | null;
          ai_summary?: string | null;
          ai_summary_at?: string | null;
          assigned_to?: string | null;
          contact_name?: string | null;
          created_at?: string;
          handling?: string;
          id?: string;
          last_message?: string | null;
          last_message_at?: string | null;
          profile_picture_url?: string | null;
          resolved_at?: string | null;
          sentiment?: string | null;
          session_id: string;
          unread_count?: number;
          user_id: string;
          whatsapp_jid: string;
        };
        Update: {
          ai_instructions?: string | null;
          ai_summary?: string | null;
          ai_summary_at?: string | null;
          assigned_to?: string | null;
          contact_name?: string | null;
          created_at?: string;
          handling?: string;
          id?: string;
          last_message?: string | null;
          last_message_at?: string | null;
          profile_picture_url?: string | null;
          resolved_at?: string | null;
          sentiment?: string | null;
          session_id?: string;
          unread_count?: number;
          user_id?: string;
          whatsapp_jid?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "whatsapp_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          conversation_id: string;
          created_at: string;
          delivery_status: string;
          direction: string;
          id: string;
          message_content: string;
          message_type: string;
          sender_jid: string | null;
          sent_at: string;
          user_id: string;
          whatsapp_message_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          delivery_status?: string;
          direction: string;
          id?: string;
          message_content?: string;
          message_type?: string;
          sender_jid?: string | null;
          sent_at: string;
          user_id: string;
          whatsapp_message_id: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          delivery_status?: string;
          direction?: string;
          id?: string;
          message_content?: string;
          message_type?: string;
          sender_jid?: string | null;
          sent_at?: string;
          user_id?: string;
          whatsapp_message_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_sessions: {
        Row: {
          connection_status: string;
          created_at: string;
          id: string;
          last_connected_at: string | null;
          phone_number: string | null;
          status_detail: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          connection_status?: string;
          created_at?: string;
          id?: string;
          last_connected_at?: string | null;
          phone_number?: string | null;
          status_detail?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          connection_status?: string;
          created_at?: string;
          id?: string;
          last_connected_at?: string | null;
          phone_number?: string | null;
          status_detail?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_whatsapp_contacts: {
        Args: { p_contacts: Json; p_user_id: string };
        Returns: number;
      };
      apply_whatsapp_statuses: {
        Args: { p_updates: Json; p_user_id: string };
        Returns: number;
      };
      ingest_whatsapp_messages: {
        Args: { p_count_unread: boolean; p_messages: Json; p_user_id: string };
        Returns: number;
      };
      trigger_follow_up_sweep: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
