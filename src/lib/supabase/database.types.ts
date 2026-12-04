
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "alert_recipients": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string,"id": string,"outlet_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email": string,"id"?: string,"outlet_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string,"id"?: string,"outlet_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "alert_recipients_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_recipients_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    }
                  ]
                },"alerts": {
                  Row: {
                    "acknowledged_at": string | null,"acknowledged_by": string | null,"created_at": string,"id": string,"kind": string,"notified_at": string | null,"notified_count": number,"outlet_id": string,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"acknowledged_by"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"notified_at"?: string | null,"notified_count"?: number,"outlet_id": string,"review_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"acknowledged_by"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"notified_at"?: string | null,"notified_count"?: number,"outlet_id"?: string,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "consent_marketing": boolean,"consent_whatsapp": boolean,"email": string | null,"first_seen_at": string,"id": string,"last_seen_at": string,"name": string,"phone_e164": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_marketing"?: boolean,"consent_whatsapp"?: boolean,"email"?: string | null,"first_seen_at"?: string,"id"?: string,"last_seen_at"?: string,"name": string,"phone_e164": string
                  }
                  Update: {
                    "consent_marketing"?: boolean,"consent_whatsapp"?: boolean,"email"?: string | null,"first_seen_at"?: string,"id"?: string,"last_seen_at"?: string,"name"?: string,"phone_e164"?: string
                  }
                  Relationships: [
                    
                  ]
                },"outlet_managers": {
                  Row: {
                    "outlet_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "outlet_id": string,"user_id": string
                  }
                  Update: {
                    "outlet_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outlet_managers_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outlet_managers_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outlet_managers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"outlets": {
                  Row: {
                    "address": string | null,"city": string,"created_at": string,"google_place_id": string | null,"google_positive_only": boolean,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"phone": string | null,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city": string,"created_at"?: string,"google_place_id"?: string | null,"google_positive_only"?: boolean,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"phone"?: string | null,"slug": string
                  }
                  Update: {
                    "address"?: string | null,"city"?: string,"created_at"?: string,"google_place_id"?: string | null,"google_positive_only"?: boolean,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"phone"?: string | null,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"products": {
                  Row: {
                    "category": string | null,"created_at": string,"emoji": string | null,"id": string,"image_url": string | null,"is_active": boolean,"name": NonNullable<Json>,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string | null,"created_at"?: string,"emoji"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": NonNullable<Json>,"sort_order"?: number
                  }
                  Update: {
                    "category"?: string | null,"created_at"?: string,"emoji"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: NonNullable<Json>,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string,"notify_email": boolean,"phone": string | null,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name": string,"notify_email"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"notify_email"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["staff_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qr_codes": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"label": string | null,"outlet_id": string,"placement": Database["public"]['Enums']["qr_placement"],"scan_count": number,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"label"?: string | null,"outlet_id": string,"placement"?: Database["public"]['Enums']["qr_placement"],"scan_count"?: number,"token"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"label"?: string | null,"outlet_id"?: string,"placement"?: Database["public"]['Enums']["qr_placement"],"scan_count"?: number,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_codes_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    }
                  ]
                },"qr_scans": {
                  Row: {
                    "id": number,"outlet_id": string,"qr_id": string,"scanned_at": string,"ua_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"outlet_id": string,"qr_id": string,"scanned_at"?: string,"ua_hash"?: string | null
                  }
                  Update: {
                    "id"?: never,"outlet_id"?: string,"qr_id"?: string,"scanned_at"?: string,"ua_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_scans_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_scans_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_scans_qr_id_fkey"
      columns: ["qr_id"]
isOneToOne: false
      referencedRelation: "qr_code_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_scans_qr_id_fkey"
      columns: ["qr_id"]
isOneToOne: false
      referencedRelation: "qr_codes"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "created_at": string,"id": string,"is_enabled": boolean,"is_required": boolean,"options": NonNullable<Json>,"outlet_id": string | null,"prompt": NonNullable<Json>,"rating_max": number,"rating_min": number,"show_if": Json | null,"sort_order": number,"type": Database["public"]['Enums']["question_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"is_required"?: boolean,"options"?: NonNullable<Json>,"outlet_id"?: string | null,"prompt": NonNullable<Json>,"rating_max"?: number,"rating_min"?: number,"show_if"?: Json | null,"sort_order"?: number,"type": Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_enabled"?: boolean,"is_required"?: boolean,"options"?: NonNullable<Json>,"outlet_id"?: string | null,"prompt"?: NonNullable<Json>,"rating_max"?: number,"rating_min"?: number,"show_if"?: Json | null,"sort_order"?: number,"type"?: Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    }
                  ]
                },"review_answers": {
                  Row: {
                    "id": number,"question_id": string | null,"question_snapshot": NonNullable<Json>,"review_id": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"question_id"?: string | null,"question_snapshot": NonNullable<Json>,"review_id": string,"value": NonNullable<Json>
                  }
                  Update: {
                    "id"?: never,"question_id"?: string | null,"question_snapshot"?: NonNullable<Json>,"review_id"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_answers_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_events": {
                  Row: {
                    "actor_id": string | null,"body": string | null,"created_at": string,"from_status": Database["public"]['Enums']["review_status"] | null,"id": string,"kind": Database["public"]['Enums']["review_event_kind"],"review_id": string,"to_status": Database["public"]['Enums']["review_status"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"body"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["review_status"] | null,"id"?: string,"kind": Database["public"]['Enums']["review_event_kind"],"review_id": string,"to_status"?: Database["public"]['Enums']["review_status"] | null
                  }
                  Update: {
                    "actor_id"?: string | null,"body"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["review_status"] | null,"id"?: string,"kind"?: Database["public"]['Enums']["review_event_kind"],"review_id"?: string,"to_status"?: Database["public"]['Enums']["review_status"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_events_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_products": {
                  Row: {
                    "product_id": string,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "product_id": string,"review_id": string
                  }
                  Update: {
                    "product_id"?: string,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "product_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_products_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"customer_id": string,"google_clicked_at": string | null,"id": string,"outlet_id": string,"placement": Database["public"]['Enums']["qr_placement"],"qr_id": string | null,"rating": number,"resolved_at": string | null,"resolved_by": string | null,"sentiment": Database["public"]['Enums']["sentiment"],"status": Database["public"]['Enums']["review_status"],"topics": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"customer_id": string,"google_clicked_at"?: string | null,"id"?: string,"outlet_id": string,"placement": Database["public"]['Enums']["qr_placement"],"qr_id"?: string | null,"rating": number,"resolved_at"?: string | null,"resolved_by"?: string | null,"sentiment"?: Database["public"]['Enums']["sentiment"],"status"?: Database["public"]['Enums']["review_status"],"topics"?: (string)[]
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"customer_id"?: string,"google_clicked_at"?: string | null,"id"?: string,"outlet_id"?: string,"placement"?: Database["public"]['Enums']["qr_placement"],"qr_id"?: string | null,"rating"?: number,"resolved_at"?: string | null,"resolved_by"?: string | null,"sentiment"?: Database["public"]['Enums']["sentiment"],"status"?: Database["public"]['Enums']["review_status"],"topics"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_qr_id_fkey"
      columns: ["qr_id"]
isOneToOne: false
      referencedRelation: "qr_code_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_qr_id_fkey"
      columns: ["qr_id"]
isOneToOne: false
      referencedRelation: "qr_codes"
      referencedColumns: ["id"]
    }
                  ]
                },"submit_throttle": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "customer_stats": {
                  Row: {
                    "avg_rating": number | null,"consent_marketing": boolean,"consent_whatsapp": boolean,"email": string | null,"first_review_at": string | null,"id": string,"last_review_at": string | null,"name": string,"negative": number | null,"outlets": (string)[] | null,"phone_e164": string,"reviews": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"outlet_stats": {
                  Row: {
                    "active_qr": number | null,"avg_rating": number | null,"avg_rating_30d": number | null,"id": string,"last_review_at": string | null,"reviews": number | null,"reviews_30d": number | null,"unresolved_negative": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"product_stats": {
                  Row: {
                    "avg_rating": number | null,"disliked": number | null,"id": string,"loved": number | null,"mentions": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"qr_code_stats": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"label": string | null,"outlet_id": string,"placement": Database["public"]['Enums']["qr_placement"],"reviews": number | null,"scan_count": number,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                           "created_at"?: string | null,"id"?: string | null,"is_active"?: boolean | null,"label"?: string | null,"outlet_id"?: string | null,"placement"?: Database["public"]['Enums']["qr_placement"] | null,"reviews"?: never,"scan_count"?: number | null,"token"?: string | null
                         }
                        Update: {
                           "created_at"?: string | null,"id"?: string | null,"is_active"?: boolean | null,"label"?: string | null,"outlet_id"?: string | null,"placement"?: Database["public"]['Enums']["qr_placement"] | null,"reviews"?: never,"scan_count"?: number | null,"token"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "qr_codes_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlet_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_outlet_id_fkey"
      columns: ["outlet_id"]
isOneToOne: false
      referencedRelation: "outlets"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accessible_outlet_ids":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["staff_role"]
                           },
"can_access_customer":
{ Args: { "target": string }; Returns: boolean
                           },
"can_access_outlet":
{ Args: { "target": string }; Returns: boolean
                           },
"dashboard_stats":
{ Args: { "p_from": string,"p_outlet_ids": (string)[],"p_to": string }; Returns: Json
                           },
"gen_qr_token":
{ Args: { "len"?: number }; Returns: string
                           },
"hit_throttle":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"insight_topics":
{ Args: { "p_from": string,"p_outlet_ids": (string)[],"p_to": string }; Returns: {
              "complaint": boolean,"n": number,"outlet_id": string,"topic": string,"week": string
            }[]
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"mfa_status":
{ Args: Record<PropertyKey, never>; Returns: {
              "enrolled": boolean,"required": boolean,"satisfied": boolean
            }[]
                           },
"report_monthly":
{ Args: { "p_from": string,"p_outlet_ids": (string)[],"p_to": string }; Returns: {
              "avg_rating": number,"customers": number,"five_star": number,"month": string,"negative": number,"negative_sentiment": number,"neutral_sentiment": number,"outlet": string,"positive_sentiment": number,"reviews": number
            }[]
                           },
"report_outlet_performance":
{ Args: { "p_from": string,"p_outlet_ids": (string)[],"p_to": string }; Returns: {
              "avg_rating": number,"avg_resolution_hours": number,"city": string,"conversion_pct": number,"five_star": number,"negative": number,"negative_pct": number,"negative_resolved": number,"negative_sentiment": number,"neutral_sentiment": number,"outlet": string,"positive_sentiment": number,"reviews": number,"scans": number
            }[]
                           },
"report_products":
{ Args: { "p_from": string,"p_outlet_ids": (string)[],"p_to": string }; Returns: {
              "avg_rating": number,"category": string,"disliked": number,"loved": number,"loved_pct": number,"mentions": number,"product": string,"top_complaints": string
            }[]
                           }
          }
          Enums: {
            "qr_placement": "table"|"counter"|"takeaway"|"delivery"|"other","question_type": "single"|"multi"|"emoji"|"stars"|"yes_no"|"short_text"|"long_text"|"products","review_event_kind": "note"|"status_change"|"contacted","review_status": "new"|"in_review"|"resolved","sentiment": "positive"|"neutral"|"negative","staff_role": "super_admin"|"manager"|"outlet_manager"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "qr_placement": ["table", "counter", "takeaway", "delivery", "other"],"question_type": ["single", "multi", "emoji", "stars", "yes_no", "short_text", "long_text", "products"],"review_event_kind": ["note", "status_change", "contacted"],"review_status": ["new", "in_review", "resolved"],"sentiment": ["positive", "neutral", "negative"],"staff_role": ["super_admin", "manager", "outlet_manager"]
          }
        }
} as const
