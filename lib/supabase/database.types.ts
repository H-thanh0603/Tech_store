
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "abuse_bans": {
                  Row: {
                    "created_at": string,"identity_hash": string,"reason": string,"until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"identity_hash": string,"reason": string,"until": string
                  }
                  Update: {
                    "created_at"?: string,"identity_hash"?: string,"reason"?: string,"until"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admin_audit_logs": {
                  Row: {
                    "action": string,"actor_label": string,"actor_user_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"payload": NonNullable<Json>,"payload_schema": string,"payload_version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_label"?: string,"actor_user_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"payload"?: NonNullable<Json>,"payload_schema"?: string,"payload_version"?: number
                  }
                  Update: {
                    "action"?: string,"actor_label"?: string,"actor_user_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"payload"?: NonNullable<Json>,"payload_schema"?: string,"payload_version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"admin_users": {
                  Row: {
                    "created_at": string,"disabled_at": string | null,"disabled_by": string | null,"display_name": string,"is_active": boolean,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"disabled_at"?: string | null,"disabled_by"?: string | null,"display_name": string,"is_active"?: boolean,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"disabled_at"?: string | null,"disabled_by"?: string | null,"display_name"?: string,"is_active"?: boolean,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"agent_activity_log": {
                  Row: {
                    "agent": string,"created_at": string,"detail": string,"id": string,"identity_hash": string,"kind": string,"session_key": string,"tool": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent": string,"created_at"?: string,"detail"?: string,"id"?: string,"identity_hash": string,"kind"?: string,"session_key": string,"tool": string
                  }
                  Update: {
                    "agent"?: string,"created_at"?: string,"detail"?: string,"id"?: string,"identity_hash"?: string,"kind"?: string,"session_key"?: string,"tool"?: string
                  }
                  Relationships: [
                    
                  ]
                },"agent_order_intents": {
                  Row: {
                    "approve_token_hash": string,"created_at": string,"decided_at": string | null,"expires_at": string,"id": string,"items": NonNullable<Json>,"order_code": string | null,"status": string,"token_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approve_token_hash": string,"created_at"?: string,"decided_at"?: string | null,"expires_at"?: string,"id"?: string,"items": NonNullable<Json>,"order_code"?: string | null,"status"?: string,"token_id": string
                  }
                  Update: {
                    "approve_token_hash"?: string,"created_at"?: string,"decided_at"?: string | null,"expires_at"?: string,"id"?: string,"items"?: NonNullable<Json>,"order_code"?: string | null,"status"?: string,"token_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agent_order_intents_token_id_fkey"
      columns: ["token_id"]
isOneToOne: false
      referencedRelation: "agent_tokens"
      referencedColumns: ["id"]
    }
                  ]
                },"agent_tokens": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"last_used_at": string | null,"name": string,"scopes": (string)[],"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"last_used_at"?: string | null,"name": string,"scopes"?: (string)[],"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"last_used_at"?: string | null,"name"?: string,"scopes"?: (string)[],"token_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"analytics_events": {
                  Row: {
                    "event_name": string,"id": number,"occurred_at": string,"payload": NonNullable<Json>,"received_at": string,"session_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_name": string,"id"?: never,"occurred_at": string,"payload"?: NonNullable<Json>,"received_at"?: string,"session_id": string
                  }
                  Update: {
                    "event_name"?: string,"id"?: never,"occurred_at"?: string,"payload"?: NonNullable<Json>,"received_at"?: string,"session_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assistant_staged_changes": {
                  Row: {
                    "action": NonNullable<Json>,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"expires_at": string,"id": string,"items": NonNullable<Json>,"kind": string,"note": string | null,"signature": string,"status": string,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"expires_at"?: string,"id": string,"items"?: NonNullable<Json>,"kind": string,"note"?: string | null,"signature": string,"status"?: string,"summary": string
                  }
                  Update: {
                    "action"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"expires_at"?: string,"id"?: string,"items"?: NonNullable<Json>,"kind"?: string,"note"?: string | null,"signature"?: string,"status"?: string,"summary"?: string
                  }
                  Relationships: [
                    
                  ]
                },"banners": {
                  Row: {
                    "created_at": string,"ends_at": string | null,"href": string,"id": string,"image_desktop_url": string | null,"image_mobile_url": string | null,"is_active": boolean,"name": string,"slot": string,"sort_order": number,"starts_at": string | null,"subtitle": string | null,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at"?: string | null,"href": string,"id"?: string,"image_desktop_url"?: string | null,"image_mobile_url"?: string | null,"is_active"?: boolean,"name": string,"slot": string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string | null,"href"?: string,"id"?: string,"image_desktop_url"?: string | null,"image_mobile_url"?: string | null,"is_active"?: boolean,"name"?: string,"slot"?: string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"brands": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"is_active": boolean,"logo_url": string | null,"name": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"logo_url"?: string | null,"name": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"logo_url"?: string | null,"name"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"campaign_briefs": {
                  Row: {
                    "created_at": string,"created_by_label": string | null,"decided_at": string | null,"decided_by_label": string | null,"discount_pct": number | null,"ends_at": string | null,"execution": string,"id": string,"mechanic": string,"rationale": string | null,"starts_at": string | null,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by_label"?: string | null,"decided_at"?: string | null,"decided_by_label"?: string | null,"discount_pct"?: number | null,"ends_at"?: string | null,"execution": string,"id"?: string,"mechanic": string,"rationale"?: string | null,"starts_at"?: string | null,"status"?: string,"title": string
                  }
                  Update: {
                    "created_at"?: string,"created_by_label"?: string | null,"decided_at"?: string | null,"decided_by_label"?: string | null,"discount_pct"?: number | null,"ends_at"?: string | null,"execution"?: string,"id"?: string,"mechanic"?: string,"rationale"?: string | null,"starts_at"?: string | null,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cart_items": {
                  Row: {
                    "cart_id": string,"created_at": string,"id": string,"price_at_add": number,"quantity": number,"updated_at": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cart_id": string,"created_at"?: string,"id"?: string,"price_at_add": number,"quantity": number,"updated_at"?: string,"variant_id": string
                  }
                  Update: {
                    "cart_id"?: string,"created_at"?: string,"id"?: string,"price_at_add"?: number,"quantity"?: number,"updated_at"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "carts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"carts": {
                  Row: {
                    "applied_coupon_id": string | null,"created_at": string,"email": string | null,"id": string,"remind_count": number,"reminded_at": string | null,"status": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_coupon_id"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"remind_count"?: number,"reminded_at"?: string | null,"status"?: string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "applied_coupon_id"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"remind_count"?: number,"reminded_at"?: string | null,"status"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "carts_applied_coupon_id_fkey"
      columns: ["applied_coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"is_active": boolean,"name": string,"parent_id": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"parent_id"?: string | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"parent_id"?: string | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"content_articles": {
                  Row: {
                    "body": string,"created_at": string,"created_by_agent": boolean,"excerpt": string,"id": string,"product_id": string | null,"slug": string,"source_snapshot": NonNullable<Json>,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by_agent"?: boolean,"excerpt"?: string,"id"?: string,"product_id"?: string | null,"slug": string,"source_snapshot"?: NonNullable<Json>,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by_agent"?: boolean,"excerpt"?: string,"id"?: string,"product_id"?: string | null,"slug"?: string,"source_snapshot"?: NonNullable<Json>,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_articles_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_articles_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_articles_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"coupon_redemptions": {
                  Row: {
                    "coupon_id": string,"created_at": string,"expires_at": string | null,"id": string,"order_id": string,"released_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_id": string,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id": string,"released_at"?: string | null
                  }
                  Update: {
                    "coupon_id"?: string,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id"?: string,"released_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupon_redemptions_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_redemptions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "code": string,"created_at": string,"discount_type": string,"discount_value": number,"ends_at": string | null,"id": string,"is_active": boolean,"maximum_discount": number | null,"minimum_order": number,"starts_at": string | null,"usage_limit": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"discount_type": string,"discount_value": number,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"maximum_discount"?: number | null,"minimum_order"?: number,"starts_at"?: string | null,"usage_limit"?: number | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"discount_type"?: string,"discount_value"?: number,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"maximum_discount"?: number | null,"minimum_order"?: number,"starts_at"?: string | null,"usage_limit"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"customer_memories": {
                  Row: {
                    "facts": NonNullable<Json>,"id": string,"session_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "facts"?: NonNullable<Json>,"id"?: string,"session_key": string,"updated_at"?: string
                  }
                  Update: {
                    "facts"?: NonNullable<Json>,"id"?: string,"session_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"customer_profiles": {
                  Row: {
                    "address_line": string | null,"city": string | null,"created_at": string,"district": string | null,"email": string | null,"full_name": string | null,"phone": string | null,"updated_at": string,"user_id": string,"ward": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string | null,"city"?: string | null,"created_at"?: string,"district"?: string | null,"email"?: string | null,"full_name"?: string | null,"phone"?: string | null,"updated_at"?: string,"user_id": string,"ward"?: string | null
                  }
                  Update: {
                    "address_line"?: string | null,"city"?: string | null,"created_at"?: string,"district"?: string | null,"email"?: string | null,"full_name"?: string | null,"phone"?: string | null,"updated_at"?: string,"user_id"?: string,"ward"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"customer_saved_products": {
                  Row: {
                    "list_type": string,"product_id": string,"saved_at": string,"snapshot": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "list_type": string,"product_id": string,"saved_at"?: string,"snapshot": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "list_type"?: string,"product_id"?: string,"saved_at"?: string,"snapshot"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_saved_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_saved_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_saved_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"flash_offers": {
                  Row: {
                    "badge": string,"created_at": string,"ends_at": string,"id": string,"is_active": boolean,"product_id": string,"sort_order": number,"starts_at": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge"?: string,"created_at"?: string,"ends_at": string,"id"?: string,"is_active"?: boolean,"product_id": string,"sort_order"?: number,"starts_at"?: string | null,"title": string
                  }
                  Update: {
                    "badge"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"is_active"?: boolean,"product_id"?: string,"sort_order"?: number,"starts_at"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "flash_offers_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flash_offers_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flash_offers_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"homepage_collection_items": {
                  Row: {
                    "collection_id": string,"created_at": string,"id": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "collection_id": string,"created_at"?: string,"id"?: string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "collection_id"?: string,"created_at"?: string,"id"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "homepage_collection_items_collection_id_fkey"
      columns: ["collection_id"]
isOneToOne: false
      referencedRelation: "homepage_collections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homepage_collection_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homepage_collection_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homepage_collection_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"homepage_collections": {
                  Row: {
                    "collection_type": string,"created_at": string,"ends_at": string | null,"filters": NonNullable<Json>,"id": string,"is_active": boolean,"slug": string,"sort_order": number,"starts_at": string | null,"subtitle": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "collection_type"?: string,"created_at"?: string,"ends_at"?: string | null,"filters"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"slug": string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "collection_type"?: string,"created_at"?: string,"ends_at"?: string | null,"filters"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"slug"?: string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"homepage_sections": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"ends_at": string | null,"eyebrow": string | null,"id": string,"is_active": boolean,"section_key": string,"section_type": string,"sort_order": number,"starts_at": string | null,"subtitle": string | null,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"ends_at"?: string | null,"eyebrow"?: string | null,"id"?: string,"is_active"?: boolean,"section_key": string,"section_type": string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"ends_at"?: string | null,"eyebrow"?: string | null,"id"?: string,"is_active"?: boolean,"section_key"?: string,"section_type"?: string,"sort_order"?: number,"starts_at"?: string | null,"subtitle"?: string | null,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inventory": {
                  Row: {
                    "created_at": string,"id": string,"low_stock_threshold": number,"quantity": number,"reserved_quantity": number,"updated_at": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"low_stock_threshold"?: number,"quantity"?: number,"reserved_quantity"?: number,"updated_at"?: string,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"low_stock_threshold"?: number,"quantity"?: number,"reserved_quantity"?: number,"updated_at"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: true
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_adjustments": {
                  Row: {
                    "actor_label": string,"created_at": string,"delta": number,"id": string,"inventory_id": string,"new_quantity": number,"note": string | null,"previous_quantity": number,"reason_code": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_label"?: string,"created_at"?: string,"delta": number,"id"?: string,"inventory_id": string,"new_quantity": number,"note"?: string | null,"previous_quantity": number,"reason_code": string,"variant_id": string
                  }
                  Update: {
                    "actor_label"?: string,"created_at"?: string,"delta"?: number,"id"?: string,"inventory_id"?: string,"new_quantity"?: number,"note"?: string | null,"previous_quantity"?: number,"reason_code"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_adjustments_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_adjustments_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_reservations": {
                  Row: {
                    "created_at": string,"expires_at": string | null,"id": string,"order_id": string,"quantity": number,"released_at": string | null,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id": string,"quantity": number,"released_at"?: string | null,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id"?: string,"quantity"?: number,"released_at"?: string | null,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_reservations_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_reservations_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "company_name": string | null,"created_at": string,"created_by_label": string | null,"customer_name": string,"id": string,"invoice_number": string,"order_id": string,"state": string,"tax_code": string | null,"total": number,"vat_amount": number,"vat_rate": number
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string | null,"created_at"?: string,"created_by_label"?: string | null,"customer_name": string,"id"?: string,"invoice_number": string,"order_id": string,"state"?: string,"tax_code"?: string | null,"total": number,"vat_amount": number,"vat_rate"?: number
                  }
                  Update: {
                    "company_name"?: string | null,"created_at"?: string,"created_by_label"?: string | null,"customer_name"?: string,"id"?: string,"invoice_number"?: string,"order_id"?: string,"state"?: string,"tax_code"?: string | null,"total"?: number,"vat_amount"?: number,"vat_rate"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"merchant_digests": {
                  Row: {
                    "created_at": string,"id": string,"payload": NonNullable<Json>,"period": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"payload": NonNullable<Json>,"period": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"period"?: string
                  }
                  Relationships: [
                    
                  ]
                },"navigation_items": {
                  Row: {
                    "created_at": string,"href": string | null,"icon_key": string | null,"id": string,"image_url": string | null,"is_active": boolean,"item_type": string,"label": string,"metadata": NonNullable<Json>,"open_in_new_tab": boolean,"parent_id": string | null,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"href"?: string | null,"icon_key"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"item_type"?: string,"label": string,"metadata"?: NonNullable<Json>,"open_in_new_tab"?: boolean,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"href"?: string | null,"icon_key"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"item_type"?: string,"label"?: string,"metadata"?: NonNullable<Json>,"open_in_new_tab"?: boolean,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "navigation_items_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "navigation_items"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_outbox": {
                  Row: {
                    "claim_token": string | null,"claimed_at": string | null,"error": string | null,"id": string,"next_retry_at": string | null,"payload": NonNullable<Json>,"queued_at": string,"retry_count": number,"sent_at": string | null,"status": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "claim_token"?: string | null,"claimed_at"?: string | null,"error"?: string | null,"id"?: string,"next_retry_at"?: string | null,"payload"?: NonNullable<Json>,"queued_at"?: string,"retry_count"?: number,"sent_at"?: string | null,"status"?: string,"type": string
                  }
                  Update: {
                    "claim_token"?: string | null,"claimed_at"?: string | null,"error"?: string | null,"id"?: string,"next_retry_at"?: string | null,"payload"?: NonNullable<Json>,"queued_at"?: string,"retry_count"?: number,"sent_at"?: string | null,"status"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_internal_notes": {
                  Row: {
                    "actor_label": string,"body": string,"created_at": string,"id": string,"order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_label"?: string,"body": string,"created_at"?: string,"id"?: string,"order_id": string
                  }
                  Update: {
                    "actor_label"?: string,"body"?: string,"created_at"?: string,"id"?: string,"order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_internal_notes_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "attributes": NonNullable<Json>,"id": string,"line_total": number,"order_id": string,"product_name": string,"quantity": number,"sku": string,"unit_price": number,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attributes"?: NonNullable<Json>,"id"?: string,"line_total": number,"order_id": string,"product_name": string,"quantity": number,"sku": string,"unit_price": number,"variant_id"?: string | null
                  }
                  Update: {
                    "attributes"?: NonNullable<Json>,"id"?: string,"line_total"?: number,"order_id"?: string,"product_name"?: string,"quantity"?: number,"sku"?: string,"unit_price"?: number,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"order_returns": {
                  Row: {
                    "admin_note": string | null,"created_at": string,"customer_note": string | null,"decided_at": string | null,"decided_by_label": string | null,"id": string,"order_id": string,"previous_order_status": string | null,"reason_code": string,"refund_amount": number | null,"requested_by_phone": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string | null,"created_at"?: string,"customer_note"?: string | null,"decided_at"?: string | null,"decided_by_label"?: string | null,"id"?: string,"order_id": string,"previous_order_status"?: string | null,"reason_code": string,"refund_amount"?: number | null,"requested_by_phone": string,"status"?: string
                  }
                  Update: {
                    "admin_note"?: string | null,"created_at"?: string,"customer_note"?: string | null,"decided_at"?: string | null,"decided_by_label"?: string | null,"id"?: string,"order_id"?: string,"previous_order_status"?: string | null,"reason_code"?: string,"refund_amount"?: number | null,"requested_by_phone"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_returns_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_risk_reviews": {
                  Row: {
                    "action": string,"actor": string,"actor_user_id": string | null,"created_at": string,"factors": NonNullable<Json>,"id": string,"note": string,"order_code": string,"order_id": string,"risk_level": string | null,"risk_score": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string,"actor_user_id"?: string | null,"created_at"?: string,"factors"?: NonNullable<Json>,"id"?: string,"note"?: string,"order_code": string,"order_id": string,"risk_level"?: string | null,"risk_score"?: number | null
                  }
                  Update: {
                    "action"?: string,"actor"?: string,"actor_user_id"?: string | null,"created_at"?: string,"factors"?: NonNullable<Json>,"id"?: string,"note"?: string,"order_code"?: string,"order_id"?: string,"risk_level"?: string | null,"risk_score"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_risk_reviews_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_status_events": {
                  Row: {
                    "actor_label": string,"created_at": string,"event_type": string,"from_status": string | null,"id": string,"order_id": string,"reason": string | null,"to_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_label"?: string,"created_at"?: string,"event_type"?: string,"from_status"?: string | null,"id"?: string,"order_id": string,"reason"?: string | null,"to_status": string
                  }
                  Update: {
                    "actor_label"?: string,"created_at"?: string,"event_type"?: string,"from_status"?: string | null,"id"?: string,"order_id"?: string,"reason"?: string | null,"to_status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_status_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "access_token_hash": string,"address_snapshot": NonNullable<Json>,"carrier": string | null,"carrier_payload": Json | null,"carrier_service": string | null,"cart_id": string | null,"coupon_snapshot": Json | null,"created_at": string,"customer_email": string | null,"customer_name": string,"customer_phone": string,"discount_total": number,"fulfillment_method": string,"gateway_pay_date": string | null,"id": string,"idempotency_key": string,"note": string | null,"order_code": string,"order_status": string,"paid_at": string | null,"payment_method": string,"payment_ref": string | null,"payment_status": string,"pickup_store_id": string | null,"risk_level": string | null,"risk_reviewed_at": string | null,"risk_score": number | null,"ship_state": string,"shipping_fee_actual": number | null,"shipping_total": number,"subtotal": number,"total": number,"tracking_code": string | null,"transfer_expires_at": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_hash": string,"address_snapshot": NonNullable<Json>,"carrier"?: string | null,"carrier_payload"?: Json | null,"carrier_service"?: string | null,"cart_id"?: string | null,"coupon_snapshot"?: Json | null,"created_at"?: string,"customer_email"?: string | null,"customer_name": string,"customer_phone": string,"discount_total"?: number,"fulfillment_method"?: string,"gateway_pay_date"?: string | null,"id"?: string,"idempotency_key": string,"note"?: string | null,"order_code": string,"order_status": string,"paid_at"?: string | null,"payment_method": string,"payment_ref"?: string | null,"payment_status": string,"pickup_store_id"?: string | null,"risk_level"?: string | null,"risk_reviewed_at"?: string | null,"risk_score"?: number | null,"ship_state"?: string,"shipping_fee_actual"?: number | null,"shipping_total"?: number,"subtotal": number,"total": number,"tracking_code"?: string | null,"transfer_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "access_token_hash"?: string,"address_snapshot"?: NonNullable<Json>,"carrier"?: string | null,"carrier_payload"?: Json | null,"carrier_service"?: string | null,"cart_id"?: string | null,"coupon_snapshot"?: Json | null,"created_at"?: string,"customer_email"?: string | null,"customer_name"?: string,"customer_phone"?: string,"discount_total"?: number,"fulfillment_method"?: string,"gateway_pay_date"?: string | null,"id"?: string,"idempotency_key"?: string,"note"?: string | null,"order_code"?: string,"order_status"?: string,"paid_at"?: string | null,"payment_method"?: string,"payment_ref"?: string | null,"payment_status"?: string,"pickup_store_id"?: string | null,"risk_level"?: string | null,"risk_reviewed_at"?: string | null,"risk_score"?: number | null,"ship_state"?: string,"shipping_fee_actual"?: number | null,"shipping_total"?: number,"subtotal"?: number,"total"?: number,"tracking_code"?: string | null,"transfer_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "carts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_pickup_store_id_fkey"
      columns: ["pickup_store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_refunds": {
                  Row: {
                    "amount": number,"created_at": string,"created_by_label": string | null,"error": string | null,"id": string,"order_id": string,"provider": string,"provider_request_id": string | null,"provider_txn_no": string | null,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by_label"?: string | null,"error"?: string | null,"id"?: string,"order_id": string,"provider"?: string,"provider_request_id"?: string | null,"provider_txn_no"?: string | null,"state"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by_label"?: string | null,"error"?: string | null,"id"?: string,"order_id"?: string,"provider"?: string,"provider_request_id"?: string | null,"provider_txn_no"?: string | null,"state"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_refunds_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"product_catalog_summary": {
                  Row: {
                    "has_discount": boolean,"image_alt": string | null,"image_url": string | null,"min_price": number | null,"product_id": string,"updated_at": string,"use_cases": (string)[] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "has_discount"?: boolean,"image_alt"?: string | null,"image_url"?: string | null,"min_price"?: number | null,"product_id": string,"updated_at"?: string,"use_cases"?: (string)[] | null
                  }
                  Update: {
                    "has_discount"?: boolean,"image_alt"?: string | null,"image_url"?: string | null,"min_price"?: number | null,"product_id"?: string,"updated_at"?: string,"use_cases"?: (string)[] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_catalog_summary_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_catalog_summary_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_catalog_summary_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_hotspots": {
                  Row: {
                    "description": string,"id": string,"label": string,"product_id": string,"sort_order": number,"x_percent": number,"y_percent": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"id"?: string,"label": string,"product_id": string,"sort_order"?: number,"x_percent": number,"y_percent": number
                  }
                  Update: {
                    "description"?: string,"id"?: string,"label"?: string,"product_id"?: string,"sort_order"?: number,"x_percent"?: number,"y_percent"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_hotspots_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_hotspots_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_hotspots_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "alt_text": string | null,"created_at": string,"id": string,"product_id": string,"sort_order": number,"url": string,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_text"?: string | null,"created_at"?: string,"id"?: string,"product_id": string,"sort_order"?: number,"url": string,"variant_id"?: string | null
                  }
                  Update: {
                    "alt_text"?: string | null,"created_at"?: string,"id"?: string,"product_id"?: string,"sort_order"?: number,"url"?: string,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_images_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"product_recommendation_stats": {
                  Row: {
                    "product_id": string,"purchase_count": number,"review_count": number,"review_rating": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "product_id": string,"purchase_count"?: number,"review_count"?: number,"review_rating"?: number,"updated_at"?: string
                  }
                  Update: {
                    "product_id"?: string,"purchase_count"?: number,"review_count"?: number,"review_rating"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_recommendation_stats_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_recommendation_stats_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_recommendation_stats_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_restock_requests": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"status": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"status"?: string,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"status"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_restock_requests_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"product_reviews": {
                  Row: {
                    "author_name": string,"body": string,"created_at": string,"id": string,"is_published": boolean,"product_id": string,"rating": number,"title": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name": string,"body": string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"product_id": string,"rating": number,"title"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "author_name"?: string,"body"?: string,"created_at"?: string,"id"?: string,"is_published"?: boolean,"product_id"?: string,"rating"?: number,"title"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_specs": {
                  Row: {
                    "created_at": string,"group_name": string,"id": string,"label": string,"product_id": string,"sort_order": number,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_name": string,"id"?: string,"label": string,"product_id": string,"sort_order"?: number,"value": string
                  }
                  Update: {
                    "created_at"?: string,"group_name"?: string,"id"?: string,"label"?: string,"product_id"?: string,"sort_order"?: number,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_specs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_specs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_specs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_use_cases": {
                  Row: {
                    "created_at": string,"id": string,"product_id": string,"use_case": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"product_id": string,"use_case": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"product_id"?: string,"use_case"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_use_cases_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_use_cases_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_use_cases_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "attributes": NonNullable<Json>,"created_at": string,"deleted_at": string | null,"id": string,"is_active": boolean,"product_id": string,"regular_price": number,"sale_price": number | null,"sku": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attributes"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"product_id": string,"regular_price": number,"sale_price"?: number | null,"sku": string,"updated_at"?: string
                  }
                  Update: {
                    "attributes"?: NonNullable<Json>,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_active"?: boolean,"product_id"?: string,"regular_price"?: number,"sale_price"?: number | null,"sku"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "brand_id": string | null,"category_id": string,"created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"is_archived": boolean,"is_featured": boolean,"is_published": boolean,"name": string,"name_nd": string | null,"search_vector": unknown,"search_vector_nd": unknown,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id"?: string | null,"category_id": string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"name": string,"name_nd"?: never,"search_vector"?: unknown,"search_vector_nd"?: unknown,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string | null,"category_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"name"?: string,"name_nd"?: never,"search_vector"?: unknown,"search_vector_nd"?: unknown,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"request_rate_limits": {
                  Row: {
                    "action_name": string,"attempt_count": number,"bucket_started_at": string,"id": string,"identity_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_name": string,"attempt_count"?: number,"bucket_started_at": string,"id"?: string,"identity_hash": string
                  }
                  Update: {
                    "action_name"?: string,"attempt_count"?: number,"bucket_started_at"?: string,"id"?: string,"identity_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"security_events": {
                  Row: {
                    "action": string,"created_at": string,"id": string,"identity_hash": string,"kind": string,"sample": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"id"?: string,"identity_hash": string,"kind": string,"sample"?: string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"id"?: string,"identity_hash"?: string,"kind"?: string,"sample"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shipping_rates": {
                  Row: {
                    "base_rate": number,"created_at": string,"free_threshold": number,"id": string,"is_active": boolean,"name": string,"per_item_rate": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_rate"?: number,"created_at"?: string,"free_threshold"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"per_item_rate"?: number,"updated_at"?: string
                  }
                  Update: {
                    "base_rate"?: number,"created_at"?: string,"free_threshold"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"per_item_rate"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"store_inventory": {
                  Row: {
                    "quantity": number,"store_id": string,"updated_at": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "quantity"?: number,"store_id": string,"updated_at"?: string,"variant_id": string
                  }
                  Update: {
                    "quantity"?: number,"store_id"?: string,"updated_at"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_inventory_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "store_inventory_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"store_inventory_reservations": {
                  Row: {
                    "created_at": string,"expires_at": string | null,"id": string,"order_id": string,"quantity": number,"released_at": string | null,"store_id": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id": string,"quantity": number,"released_at"?: string | null,"store_id": string,"variant_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string | null,"id"?: string,"order_id"?: string,"quantity"?: number,"released_at"?: string | null,"store_id"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_inventory_reservations_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "store_inventory_reservations_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "store_inventory_reservations_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"stores": {
                  Row: {
                    "created_at": string,"district": string,"id": string,"is_active": boolean,"name": string,"opening_hours": string,"phone": string | null,"province": string,"slug": string,"street_address": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"district": string,"id"?: string,"is_active"?: boolean,"name": string,"opening_hours"?: string,"phone"?: string | null,"province": string,"slug": string,"street_address": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"district"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"opening_hours"?: string,"phone"?: string | null,"province"?: string,"slug"?: string,"street_address"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "catalog_products": {
                  Row: {
                    "available_stock": number | null,"brand_id": string | null,"brand_name": string | null,"brand_slug": string | null,"category_id": string | null,"category_name": string | null,"category_slug": string | null,"created_at": string | null,"description": string | null,"has_discount": boolean | null,"id": string | null,"image_alt": string | null,"image_url": string | null,"is_featured": boolean | null,"min_price": number | null,"name": string | null,"search_vector": unknown,"search_vector_nd": unknown,"slug": string | null,"use_cases": (string)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_products_cached": {
                  Row: {
                    "available_stock": number | null,"brand_id": string | null,"brand_name": string | null,"brand_slug": string | null,"category_id": string | null,"category_name": string | null,"category_slug": string | null,"created_at": string | null,"description": string | null,"has_discount": boolean | null,"id": string | null,"image_alt": string | null,"image_url": string | null,"is_featured": boolean | null,"min_price": number | null,"name": string | null,"search_vector": unknown,"search_vector_nd": unknown,"slug": string | null,"use_cases": (string)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"public_product_reviews": {
                  Row: {
                    "author_name": string | null,"body": string | null,"created_at": string | null,"id": string | null,"is_published": boolean | null,"product_id": string | null,"rating": number | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "author_name"?: string | null,"body"?: string | null,"created_at"?: string | null,"id"?: string | null,"is_published"?: boolean | null,"product_id"?: string | null,"rating"?: number | null,"title"?: string | null
                         }
                        Update: {
                           "author_name"?: string | null,"body"?: string | null,"created_at"?: string | null,"id"?: string | null,"is_published"?: boolean | null,"product_id"?: string | null,"rating"?: number | null,"title"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "catalog_products_cached"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_add_order_note":
{ Args: { "p_actor_label"?: string,"p_body": string,"p_order_code": string }; Returns: Json
                           },
"admin_adjust_inventory":
{ Args: { "p_actor_label"?: string,"p_delta": number,"p_expected_quantity"?: number,"p_low_stock_threshold"?: number,"p_note"?: string,"p_reason_code": string,"p_variant_id": string }; Returns: Json
                           },
"admin_bulk_adjust_price":
{ Args: { "p_actor_label"?: string,"p_mode": string,"p_product_ids": (string)[],"p_value": number }; Returns: Json
                           },
"admin_bulk_set_stock":
{ Args: { "p_actor_label"?: string,"p_product_ids": (string)[],"p_quantity": number }; Returns: Json
                           },
"admin_coupon_usage":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_dashboard_kpis":
{ Args: { "p_now"?: string }; Returns: Json
                           },
"admin_dashboard_stats_7d":
{ Args: { "p_now"?: string }; Returns: Json
                           },
"admin_decide_return":
{ Args: { "p_actor_label"?: string,"p_admin_note"?: string,"p_approve": boolean,"p_refund_amount"?: number,"p_restock"?: boolean,"p_return_id": string }; Returns: Json
                           },
"admin_list_audit_logs":
{ Args: { "p_action"?: string,"p_entity_type"?: string,"p_from"?: string,"p_limit"?: number,"p_offset"?: number,"p_to"?: string }; Returns: Json
                           },
"admin_list_customers":
{ Args: { "p_page"?: number,"p_page_size"?: number,"p_search"?: string }; Returns: Json
                           },
"admin_list_inventory":
{ Args: { "p_brand_id"?: string,"p_category_id"?: string,"p_page"?: number,"p_page_size"?: number,"p_search"?: string,"p_sort"?: string,"p_sort_dir"?: string,"p_stock"?: string }; Returns: Json
                           },
"admin_list_inventory_adjustments":
{ Args: { "p_limit"?: number,"p_variant_id": string }; Returns: Json
                           },
"admin_list_orders":
{ Args: { "p_date_from"?: string,"p_date_to"?: string,"p_order_status"?: string,"p_page"?: number,"p_page_size"?: number,"p_payment_method"?: string,"p_payment_status"?: string,"p_search"?: string,"p_sort"?: string,"p_sort_dir"?: string }; Returns: Json
                           },
"admin_list_products":
{ Args: { "p_brand_id"?: string,"p_category_id"?: string,"p_page"?: number,"p_page_size"?: number,"p_search"?: string,"p_sort"?: string,"p_sort_dir"?: string,"p_status"?: string,"p_stock"?: string }; Returns: Json
                           },
"admin_list_returns":
{ Args: { "p_page"?: number,"p_page_size"?: number,"p_status"?: string }; Returns: Json
                           },
"admin_manage_staff_account":
{ Args: { "p_actor_user_id": string,"p_display_name": string,"p_is_active": boolean,"p_role": string,"p_target_user_id": string }; Returns: Json
                           },
"admin_orders_by_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_revenue_by_category":
{ Args: { "p_days"?: number,"p_now"?: string }; Returns: Json
                           },
"admin_revenue_by_day":
{ Args: { "p_days"?: number,"p_now"?: string }; Returns: Json
                           },
"admin_revoke_staff_sessions":
{ Args: { "p_actor_user_id": string,"p_target_user_id": string }; Returns: Json
                           },
"admin_sales_funnel":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_set_store_stock":
{ Args: { "p_actor_label"?: string,"p_expected_quantity"?: number,"p_quantity": number,"p_store_id": string,"p_variant_id": string }; Returns: Json
                           },
"admin_stock_alerts":
{ Args: { "p_limit"?: number }; Returns: Json
                           },
"admin_top_products":
{ Args: { "p_days"?: number,"p_limit"?: number,"p_metric"?: string,"p_now"?: string }; Returns: Json
                           },
"admin_update_order":
{ Args: { "p_actor_label"?: string,"p_order_code": string,"p_order_status"?: string,"p_payment_status"?: string,"p_reason"?: string }; Returns: Json
                           },
"admin_vn_day_start":
{ Args: { "p_ts": string }; Returns: string
                           },
"admin_vn_month_start":
{ Args: { "p_ts": string }; Returns: string
                           },
"available_store_stock":
{ Args: { "p_store_id": string,"p_variant_id": string }; Returns: number
                           },
"available_variant_stock":
{ Args: { "p_variant_id": string }; Returns: number
                           },
"calculate_shipping":
{ Args: { "p_item_count": number,"p_subtotal": number }; Returns: Json
                           },
"cart_add_item":
{ Args: { "p_cart_token_hash": string,"p_quantity": number,"p_variant_id": string }; Returns: Json
                           },
"cart_apply_coupon":
{ Args: { "p_cart_token_hash": string,"p_code": string }; Returns: Json
                           },
"cart_capture_email":
{ Args: { "p_cart_token_hash": string,"p_email": string }; Returns: Json
                           },
"cart_get":
{ Args: { "p_cart_token_hash": string }; Returns: Json
                           },
"cart_remove_item":
{ Args: { "p_cart_token_hash": string,"p_item_id": string }; Returns: Json
                           },
"cart_update_item":
{ Args: { "p_cart_token_hash": string,"p_item_id": string,"p_quantity": number }; Returns: Json
                           },
"check_rate_limit":
{ Args: { "p_action": string,"p_identity": string,"p_limit"?: number,"p_window_minutes"?: number }; Returns: boolean
                           },
"claim_notification_outbox":
{ Args: { "p_claim_token": string,"p_limit": number }; Returns: {
              "id": string,"payload": Json,"retry_count": number,"type": string
            }[]
                           },
"content_is_safe_href":
{ Args: { "p_href": string }; Returns: boolean
                           },
"content_is_visible":
{ Args: { "p_ends_at": string,"p_starts_at": string }; Returns: boolean
                           },
"customer_cancel_order":
{ Args: { "p_access_token_hash": string,"p_order_code": string,"p_phone": string,"p_reason"?: string }; Returns: Json
                           },
"customer_delete_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"customer_export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"customer_get_profile":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"customer_list_orders":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"customer_submit_product_review":
{ Args: { "p_body": string,"p_product_id": string,"p_rating": number,"p_title": string }; Returns: Json
                           },
"customer_sync_saved_products":
{ Args: { "p_lists": Json }; Returns: Json
                           },
"customer_upsert_profile":
{ Args: { "p_profile": Json }; Returns: Json
                           },
"find_laptop_candidates":
{ Args: { "p_budget": number,"p_use_case": string }; Returns: {
              "attributes": Json,"image_alt": string,"image_url": string,"name": string,"price": number,"sku": string,"slug": string,"variant_id": string
            }[]
                           },
"find_laptop_offers":
{ Args: { "p_budget": number,"p_use_case": string }; Returns: {
              "image_alt": string,"image_url": string,"name": string,"price": number,"sku": string,"slug": string,"variant_id": string
            }[]
                           },
"issue_invoice":
{ Args: { "p_actor_label"?: string,"p_company_name"?: string,"p_order_id": string,"p_tax_code"?: string }; Returns: Json
                           },
"normalize_vietnamese":
{ Args: { "p_text": string }; Returns: string
                           },
"order_get_by_access":
{ Args: { "p_access_token_hash": string,"p_order_code": string }; Returns: Json
                           },
"order_mark_paid_by_gateway":
{ Args: { "p_order_code": string,"p_vnp_amount": number,"p_vnp_pay_date"?: string,"p_vnp_transaction_no": string }; Returns: Json
                           },
"order_track":
{ Args: { "p_identity_hash": string,"p_new_access_token_hash": string,"p_order_code": string,"p_phone": string }; Returns: Json
                           },
"pickup_stores_for_cart":
{ Args: { "p_cart_token_hash": string }; Returns: Json
                           },
"place_order":
{ Args: { "p_cart_token_hash": string,"p_client_identity_hash"?: string,"p_coupon_code"?: string,"p_customer": Json,"p_idempotency_key": string,"p_order_access_token_hash": string,"p_payment_method": string }; Returns: Json
                           },
"place_order_internal":
{ Args: { "p_cart_token_hash": string,"p_coupon_code"?: string,"p_customer": Json,"p_idempotency_key": string,"p_order_access_token_hash": string,"p_payment_method": string,"p_user_id"?: string }; Returns: Json
                           },
"product_catalog_summary_refresh":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"product_catalog_summary_upsert":
{ Args: { "p_product_id": string }; Returns: undefined
                           },
"product_pickup_availability":
{ Args: { "p_product_id": string }; Returns: Json
                           },
"product_recommendation_stats_refresh":
{ Args: { "p_product_id"?: string }; Returns: number
                           },
"product_recommendation_stats_upsert":
{ Args: { "p_product_id": string }; Returns: undefined
                           },
"product_variant_availability":
{ Args: { "p_product_id": string }; Returns: {
              "available_stock": number,"variant_id": string
            }[]
                           },
"purge_checkout_hot_tables":
{ Args: { "p_rate_limit_days"?: number }; Returns: Json
                           },
"purge_expired_logs":
{ Args: { "p_analytics_days"?: number,"p_audit_days"?: number,"p_cart_days"?: number,"p_outbox_days"?: number,"p_rate_limit_days"?: number }; Returns: Json
                           },
"purge_stale_memories":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"queue_abandoned_cart_emails":
{ Args: { "p_batch_size"?: number,"p_idle_minutes"?: number }; Returns: Json
                           },
"recommend_products":
{ Args: { "p_limit"?: number,"p_product_id": string }; Returns: {
              "available_stock": number,"brand_name": string,"category_slug": string,"has_discount": boolean,"id": string,"image_alt": string,"image_url": string,"min_price": number,"name": string,"slug": string
            }[]
                           },
"refresh_catalog_cache":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"refresh_product_search_vector":
{ Args: { "p_product_id": string }; Returns: undefined
                           },
"release_expired_reservations":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"request_order_return":
{ Args: { "p_access_token_hash": string,"p_customer_note"?: string,"p_order_code": string,"p_phone": string,"p_reason_code": string }; Returns: Json
                           },
"show_limit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"show_trgm":
{ Args: { "": string }; Returns: (string)[]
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
  "public": {
          Enums: {
            
          }
        }
} as const
