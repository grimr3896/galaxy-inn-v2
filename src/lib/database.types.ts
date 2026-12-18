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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          ip_address: unknown
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          ip_address?: unknown
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          ip_address?: unknown
        }
        Relationships: []
      }
      business_settings: {
        Row: {
          business_name: string
          currency_code: string
          id: number
          receipt_footer: string | null
          tax_rate: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string
          currency_code?: string
          id?: number
          receipt_footer?: string | null
          tax_rate?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          business_name?: string
          currency_code?: string
          id?: number
          receipt_footer?: string | null
          tax_rate?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      cash_sessions: {
        Row: {
          cashier_id: string
          closed_at: string | null
          counted_cash: number | null
          expected_cash: number
          id: string
          notes: string | null
          opened_at: string
          opening_float: number
          status: string
          variance: number | null
        }
        ComputedFields: never
        Insert: {
          cashier_id: string
          closed_at?: string | null
          counted_cash?: number | null
          expected_cash?: number
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float?: number
          status?: string
          variance?: number | null
        }
        Update: {
          cashier_id?: string
          closed_at?: string | null
          counted_cash?: number | null
          expected_cash?: number
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float?: number
          status?: string
          variance?: number | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          id: string
          incurred_at: string
          payment_method: string
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          description: string
          id?: string
          incurred_at?: string
          payment_method?: string
          recorded_by?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          id?: string
          incurred_at?: string
          payment_method?: string
          recorded_by?: string | null
        }
        Relationships: []
      }
      inventory_balances: {
        Row: {
          product_id: string
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          product_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          product_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "product_stock_summary"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          movement_type: string
          notes: string | null
          product_id: string
          quantity_delta: number
          reference_id: string | null
          reference_type: string | null
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type: string
          notes?: string | null
          product_id: string
          quantity_delta: number
          reference_id?: string | null
          reference_type?: string | null
          unit_cost?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type?: string
          notes?: string | null
          product_id?: string
          quantity_delta?: number
          reference_id?: string | null
          reference_type?: string | null
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock_summary"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string
          received_by: string | null
          reference: string | null
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method: string
          received_by?: string | null
          reference?: string | null
          sale_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string
          received_by?: string | null
          reference?: string | null
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          bottle_price: number
          bottle_size_ml: number | null
          brand: string | null
          category_id: string | null
          cost_price: number
          created_at: string
          id: string
          is_active: boolean
          name: string
          product_type: string
          shot_price: number | null
          shot_size_ml: number | null
          sku: string | null
          track_stock: boolean
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          bottle_price?: number
          bottle_size_ml?: number | null
          brand?: string | null
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          product_type?: string
          shot_price?: number | null
          shot_size_ml?: number | null
          sku?: string | null
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          bottle_price?: number
          bottle_size_ml?: number | null
          brand?: string | null
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          product_type?: string
          shot_price?: number | null
          shot_size_ml?: number | null
          sku?: string | null
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          is_active: boolean
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          is_active?: boolean
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_items: {
        Row: {
          id: string
          line_total: number | null
          product_id: string
          purchase_id: string
          quantity: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          line_total?: never
          product_id: string
          purchase_id: string
          quantity: number
          unit_cost: number
        }
        Update: {
          id?: string
          line_total?: never
          product_id?: string
          purchase_id?: string
          quantity?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock_summary"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          created_at: string
          id: string
          invoice_number: string | null
          notes: string | null
          received_at: string
          received_by: string | null
          status: string
          subtotal: number
          supplier_id: string | null
          total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invoice_number?: string | null
          notes?: string | null
          received_at?: string
          received_by?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          total?: number
        }
        Update: {
          created_at?: string
          id?: string
          invoice_number?: string | null
          notes?: string | null
          received_at?: string
          received_by?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          discount_amount: number
          id: string
          item_name: string
          line_total: number
          product_id: string
          quantity: number
          sale_id: string
          sale_type: string
          unit_cost: number
          unit_price: number
          volume_ml: number | null
        }
        ComputedFields: never
        Insert: {
          discount_amount?: number
          id?: string
          item_name: string
          line_total: number
          product_id: string
          quantity: number
          sale_id: string
          sale_type?: string
          unit_cost?: number
          unit_price: number
          volume_ml?: number | null
        }
        Update: {
          discount_amount?: number
          id?: string
          item_name?: string
          line_total?: number
          product_id?: string
          quantity?: number
          sale_id?: string
          sale_type?: string
          unit_cost?: number
          unit_price?: number
          volume_ml?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock_summary"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          amount_paid: number
          cashier_id: string | null
          change_due: number
          created_at: string
          discount_amount: number
          id: string
          notes: string | null
          receipt_number: number
          status: string
          subtotal: number
          tax_amount: number
          total: number
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          cashier_id?: string | null
          change_due?: number
          created_at?: string
          discount_amount?: number
          id?: string
          notes?: string | null
          receipt_number?: never
          status?: string
          subtotal?: number
          tax_amount?: number
          total?: number
        }
        Update: {
          amount_paid?: number
          cashier_id?: string | null
          change_due?: number
          created_at?: string
          discount_amount?: number
          id?: string
          notes?: string | null
          receipt_number?: never
          status?: string
          subtotal?: number
          tax_amount?: number
          total?: number
        }
        Relationships: []
      }
      staff_members: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          notes: string | null
          phone: string | null
          role: string
          staff_code: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          notes?: string | null
          phone?: string | null
          role?: string
          staff_code?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          phone?: string | null
          role?: string
          staff_code?: string | null
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      waiter_collections: {
        Row: {
          amount_due: number
          amount_received: number
          cashier_id: string | null
          id: string
          notes: string | null
          payment_method: string | null
          received_at: string
          waiter_tab_id: string
        }
        ComputedFields: never
        Insert: {
          amount_due?: number
          amount_received?: number
          cashier_id?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          received_at?: string
          waiter_tab_id: string
        }
        Update: {
          amount_due?: number
          amount_received?: number
          cashier_id?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          received_at?: string
          waiter_tab_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiter_collections_waiter_tab_id_fkey"
            columns: ["waiter_tab_id"]
            isOneToOne: false
            referencedRelation: "open_waiter_issues"
            referencedColumns: ["waiter_tab_id"]
          },
          {
            foreignKeyName: "waiter_collections_waiter_tab_id_fkey"
            columns: ["waiter_tab_id"]
            isOneToOne: false
            referencedRelation: "waiter_tabs"
            referencedColumns: ["id"]
          },
        ]
      }
      waiter_issues: {
        Row: {
          id: string
          issued_at: string
          issued_by: string | null
          product_id: string
          quantity: number
          returned_quantity: number
          sale_type: string
          status: string
          waiter_tab_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          product_id: string
          quantity: number
          returned_quantity?: number
          sale_type?: string
          status?: string
          waiter_tab_id: string
        }
        Update: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          product_id?: string
          quantity?: number
          returned_quantity?: number
          sale_type?: string
          status?: string
          waiter_tab_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiter_issues_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_stock_summary"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "waiter_issues_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiter_issues_waiter_tab_id_fkey"
            columns: ["waiter_tab_id"]
            isOneToOne: false
            referencedRelation: "open_waiter_issues"
            referencedColumns: ["waiter_tab_id"]
          },
          {
            foreignKeyName: "waiter_issues_waiter_tab_id_fkey"
            columns: ["waiter_tab_id"]
            isOneToOne: false
            referencedRelation: "waiter_tabs"
            referencedColumns: ["id"]
          },
        ]
      }
      waiter_tabs: {
        Row: {
          guest_name: string | null
          id: string
          opened_at: string
          opened_by: string | null
          settled_at: string | null
          status: string
          table_label: string | null
          waiter_id: string
        }
        ComputedFields: never
        Insert: {
          guest_name?: string | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          settled_at?: string | null
          status?: string
          table_label?: string | null
          waiter_id: string
        }
        Update: {
          guest_name?: string | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          settled_at?: string | null
          status?: string
          table_label?: string | null
          waiter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiter_tabs_waiter_id_fkey"
            columns: ["waiter_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      daily_sales_summary: {
        Row: {
          amount_collected: number | null
          business_date: string | null
          change_given: number | null
          discounts: number | null
          net_sales: number | null
          subtotal: number | null
          taxes: number | null
          transaction_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      open_waiter_issues: {
        Row: {
          issue_id: string | null
          issued_at: string | null
          product_name: string | null
          quantity_issued: number | null
          quantity_unreturned: number | null
          returned_quantity: number | null
          sale_type: string | null
          status: string | null
          table_label: string | null
          waiter_name: string | null
          waiter_tab_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      product_stock_summary: {
        Row: {
          bottle_price: number | null
          bottle_size_ml: number | null
          brand: string | null
          cost_price: number | null
          is_active: boolean | null
          product_id: string | null
          product_name: string | null
          product_type: string | null
          shot_price: number | null
          shot_size_ml: number | null
          stock_quantity: number | null
          unit: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      sales_by_payment_method: {
        Row: {
          amount_collected: number | null
          business_date: string | null
          payment_method: string | null
          transaction_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      adjust_inventory: {
        Args: {
          p_notes?: string
          p_product_id: string
          p_quantity_delta: number
        }
        Returns: undefined
      }
      checkout_sale: {
        Args: {
          p_discount?: number
          p_items: Json
          p_notes?: string
          p_payments: Json
        }
        Returns: string
      }
      current_app_role: { Args: Record<PropertyKey, never>; Returns: string }
      is_admin_or_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      issue_waiter_item: {
        Args: {
          p_product_id: string
          p_quantity: number
          p_sale_type?: string
          p_waiter_tab_id: string
        }
        Returns: string
      }
      receive_purchase: { Args: { p_purchase_id: string }; Returns: undefined }
      return_waiter_item: {
        Args: { p_issue_id: string; p_quantity: number }
        Returns: undefined
      }
      settle_waiter_tab: {
        Args: {
          p_amount_received: number
          p_notes?: string
          p_payment_method: string
          p_waiter_tab_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
