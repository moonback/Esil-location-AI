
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
            "audit_log": {
                  Row: {
                    "changed_by": string | null,"changes": NonNullable<Json>,"created_at": string,"id": number,"record_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"changes": NonNullable<Json>,"created_at"?: string,"id"?: never,"record_id": string,"table_name": string
                  }
                  Update: {
                    "changed_by"?: string | null,"changes"?: NonNullable<Json>,"created_at"?: string,"id"?: never,"record_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blog_categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"image_url": string | null,"intro": string | null,"is_active": boolean,"name": string,"parent_id": string | null,"seo_description": string | null,"seo_focus_keyword": string | null,"seo_title": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"intro"?: string | null,"is_active"?: boolean,"name": string,"parent_id"?: string | null,"seo_description"?: string | null,"seo_focus_keyword"?: string | null,"seo_title"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"intro"?: string | null,"is_active"?: boolean,"name"?: string,"parent_id"?: string | null,"seo_description"?: string | null,"seo_focus_keyword"?: string | null,"seo_title"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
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
                },"company_settings": {
                  Row: {
                    "address": string | null,"admin_notification_email": string | null,"announcement_ends_on": string | null,"announcement_link": string | null,"announcement_starts_on": string | null,"announcement_text": string | null,"announcement_variant": string,"catalog_filters": (string)[],"cms_ai_model": string | null,"cms_ai_image_model": string | null,"city": string | null,"company_name": string,"delivery_fee_cents": number,"duration_coefficients": (number)[],"email": string | null,"favicon_url": string | null,"floating_contact": NonNullable<Json>,"id": number,"legal_notice": string | null,"logo_url": string | null,"phone": string | null,"postal_code": string | null,"quote_default_conditions": string | null,"quote_footer": string | null,"quote_pdf": NonNullable<Json>,"quote_validity_days": number,"rental_terms": string | null,"siret": string | null,"theme": NonNullable<Json>,"updated_at": string,"vat_number": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"admin_notification_email"?: string | null,"announcement_ends_on"?: string | null,"announcement_link"?: string | null,"announcement_starts_on"?: string | null,"announcement_text"?: string | null,"announcement_variant"?: string,"catalog_filters"?: (string)[],"cms_ai_model"?: string | null,"cms_ai_image_model"?: string | null,"city"?: string | null,"company_name"?: string,"delivery_fee_cents"?: number,"duration_coefficients"?: (number)[],"email"?: string | null,"favicon_url"?: string | null,"floating_contact"?: NonNullable<Json>,"id"?: number,"legal_notice"?: string | null,"logo_url"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"quote_default_conditions"?: string | null,"quote_footer"?: string | null,"quote_pdf"?: NonNullable<Json>,"quote_validity_days"?: number,"rental_terms"?: string | null,"siret"?: string | null,"theme"?: NonNullable<Json>,"updated_at"?: string,"vat_number"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"admin_notification_email"?: string | null,"announcement_ends_on"?: string | null,"announcement_link"?: string | null,"announcement_starts_on"?: string | null,"announcement_text"?: string | null,"announcement_variant"?: string,"catalog_filters"?: (string)[],"cms_ai_model"?: string | null,"cms_ai_image_model"?: string | null,"city"?: string | null,"company_name"?: string,"delivery_fee_cents"?: number,"duration_coefficients"?: (number)[],"email"?: string | null,"favicon_url"?: string | null,"floating_contact"?: NonNullable<Json>,"id"?: number,"legal_notice"?: string | null,"logo_url"?: string | null,"phone"?: string | null,"postal_code"?: string | null,"quote_default_conditions"?: string | null,"quote_footer"?: string | null,"quote_pdf"?: NonNullable<Json>,"quote_validity_days"?: number,"rental_terms"?: string | null,"siret"?: string | null,"theme"?: NonNullable<Json>,"updated_at"?: string,"vat_number"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"contact_messages": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"is_read": boolean,"message": string,"name": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"is_read"?: boolean,"message": string,"name": string,"phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"is_read"?: boolean,"message"?: string,"name"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"email_templates": {
                  Row: {
                    "intro": string,"key": string,"outro": string,"subject": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "intro"?: string,"key": string,"outro"?: string,"subject": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "intro"?: string,"key"?: string,"outro"?: string,"subject"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_templates_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"faq_items": {
                  Row: {
                    "answer": string,"created_at": string,"id": string,"is_active": boolean,"question": string,"sort_order": number,"theme": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"question": string,"sort_order"?: number,"theme": string,"updated_at"?: string
                  }
                  Update: {
                    "answer"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"question"?: string,"sort_order"?: number,"theme"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"media": {
                  Row: {
                    "alt": string,"created_at": string,"created_by": string | null,"focus": string,"folder": string,"id": string,"media_type": string,"storage_path": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt": string,"created_at"?: string,"created_by"?: string | null,"focus"?: string,"folder"?: string,"id"?: string,"media_type"?: string,"storage_path": string,"url": string
                  }
                  Update: {
                    "alt"?: string,"created_at"?: string,"created_by"?: string | null,"focus"?: string,"folder"?: string,"id"?: string,"media_type"?: string,"storage_path"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "media_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"menus": {
                  Row: {
                    "items": NonNullable<Json>,"key": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "items"?: NonNullable<Json>,"key": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "items"?: NonNullable<Json>,"key"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "menus_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_log": {
                  Row: {
                    "attempts": number,"created_at": string,"entity_id": string,"error": string | null,"event": string,"id": string,"provider_id": string | null,"recipient": string,"status": Database["public"]['Enums']["notification_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"entity_id": string,"error"?: string | null,"event": string,"id"?: string,"provider_id"?: string | null,"recipient": string,"status"?: Database["public"]['Enums']["notification_status"],"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"entity_id"?: string,"error"?: string | null,"event"?: string,"id"?: string,"provider_id"?: string | null,"recipient"?: string,"status"?: Database["public"]['Enums']["notification_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"page_versions": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"created_by": string | null,"id": string,"page_id": string,"publish_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"page_id": string,"publish_at"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"page_id"?: string,"publish_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "page_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "page_versions_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "pages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "page_versions_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "published_pages"
      referencedColumns: ["id"]
    }
                  ]
                },"pages": {
                  Row: {
                    "author_id": string | null,"category_id": string | null,"created_at": string,"draft": NonNullable<Json>,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["page_kind"],"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"draft"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["page_kind"],"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"draft"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["page_kind"],"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pages_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "blog_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "alt": string | null,"created_at": string,"id": string,"product_id": string,"sort_order": number,"storage_path": string | null,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"product_id": string,"sort_order"?: number,"storage_path"?: string | null,"url": string
                  }
                  Update: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"product_id"?: string,"sort_order"?: number,"storage_path"?: string | null,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "category_id": string,"created_at": string,"daily_price_cents": number,"degressive_pricing": boolean,"description": string | null,"external_ref": string | null,"features": NonNullable<Json>,"id": string,"is_active": boolean,"is_featured": boolean,"name": string,"seo_description": string | null,"seo_focus_keyword": string | null,"seo_keywords": (string)[],"seo_title": string | null,"short_description": string | null,"slug": string,"stock_quantity": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"daily_price_cents": number,"degressive_pricing"?: boolean,"description"?: string | null,"external_ref"?: string | null,"features"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"name": string,"seo_description"?: string | null,"seo_focus_keyword"?: string | null,"seo_keywords"?: (string)[],"seo_title"?: string | null,"short_description"?: string | null,"slug": string,"stock_quantity"?: number,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"daily_price_cents"?: number,"degressive_pricing"?: boolean,"description"?: string | null,"external_ref"?: string | null,"features"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"name"?: string,"seo_description"?: string | null,"seo_focus_keyword"?: string | null,"seo_keywords"?: (string)[],"seo_title"?: string | null,"short_description"?: string | null,"slug"?: string,"stock_quantity"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"seo_agent_events": {
                  Row: { "created_at": string,"event_type": string,"id": number,"message": string,"metadata": NonNullable<Json>,"run_id": string | null,"status": string }
                  Insert: { "created_at"?: string,"event_type": string,"id"?: never,"message": string,"metadata"?: NonNullable<Json>,"run_id"?: string | null,"status"?: string }
                  Update: { "created_at"?: string,"event_type"?: string,"id"?: never,"message"?: string,"metadata"?: NonNullable<Json>,"run_id"?: string | null,"status"?: string }
                  Relationships: []
                  }, "seo_page_audits": {
                  Row: { "audited_at": string,"category_id": string | null,"canonical_url": string | null,"findings": NonNullable<Json>,"http_status": number | null,"id": string,"indexable": boolean,"observed_description": string | null,"observed_h1": string | null,"observed_title": string | null,"page_id": string | null,"page_type": string,"product_id": string | null,"run_id": string,"score": number,"source_hash": string,"url": string }
                  Insert: { "audited_at"?: string,"category_id"?: string | null,"canonical_url"?: string | null,"findings"?: NonNullable<Json>,"http_status"?: number | null,"id"?: string,"indexable"?: boolean,"observed_description"?: string | null,"observed_h1"?: string | null,"observed_title"?: string | null,"page_id"?: string | null,"page_type"?: string,"product_id"?: string | null,"run_id": string,"score"?: number,"source_hash": string,"url": string }
                  Update: { "audited_at"?: string,"category_id"?: string | null,"canonical_url"?: string | null,"findings"?: NonNullable<Json>,"http_status"?: number | null,"id"?: string,"indexable"?: boolean,"observed_description"?: string | null,"observed_h1"?: string | null,"observed_title"?: string | null,"page_id"?: string | null,"page_type"?: string,"product_id"?: string | null,"run_id"?: string,"score"?: number,"source_hash"?: string,"url"?: string }
                  Relationships: []
                  }, "seo_proposals": {
                  Row: { "applied_at": string | null,"audit_id": string,"confidence": number,"created_at": string,"current_value": string | null,"decided_at": string | null,"decided_by": string | null,"field_name": string,"id": string,"previous_value": string | null,"priority": string,"product_id": string,"proposed_value": string,"rationale": string,"source_hash": string,"status": string,"target_keyword": string | null,"updated_at": string }
                  Insert: { "applied_at"?: string | null,"audit_id": string,"confidence"?: number,"created_at"?: string,"current_value"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"field_name": string,"id"?: string,"previous_value"?: string | null,"priority"?: string,"product_id": string,"proposed_value": string,"rationale": string,"source_hash": string,"status"?: string,"target_keyword"?: string | null,"updated_at"?: string }
                  Update: { "applied_at"?: string | null,"audit_id"?: string,"confidence"?: number,"created_at"?: string,"current_value"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"field_name"?: string,"id"?: string,"previous_value"?: string | null,"priority"?: string,"product_id"?: string,"proposed_value"?: string,"rationale"?: string,"source_hash"?: string,"status"?: string,"target_keyword"?: string | null,"updated_at"?: string }
                  Relationships: []
                  }, "seo_runs": {
                  Row: { "created_at": string,"error_message": string | null,"finished_at": string | null,"findings_count": number,"id": string,"idempotency_key": string,"products_audited": number,"products_discovered": number,"proposals_count": number,"started_at": string | null,"status": string,"summary": NonNullable<Json>,"trigger_source": string }
                  Insert: { "created_at"?: string,"error_message"?: string | null,"finished_at"?: string | null,"findings_count"?: number,"id"?: string,"idempotency_key": string,"products_audited"?: number,"products_discovered"?: number,"proposals_count"?: number,"started_at"?: string | null,"status"?: string,"summary"?: NonNullable<Json>,"trigger_source"?: string }
                  Update: { "created_at"?: string,"error_message"?: string | null,"finished_at"?: string | null,"findings_count"?: number,"id"?: string,"idempotency_key"?: string,"products_audited"?: number,"products_discovered"?: number,"proposals_count"?: number,"started_at"?: string | null,"status"?: string,"summary"?: NonNullable<Json>,"trigger_source"?: string }
                  Relationships: []
                  }, "seo_search_console_daily": {
                  Row: { "clicks": number,"collected_at": string,"ctr": number,"date": string,"device": string,"id": number,"impressions": number,"page": string,"position": number,"query": string }
                  Insert: { "clicks": number,"collected_at"?: string,"ctr": number,"date": string,"device": string,"id"?: never,"impressions": number,"page": string,"position": number,"query": string }
                  Update: { "clicks"?: number,"collected_at"?: string,"ctr"?: number,"date"?: string,"device"?: string,"id"?: never,"impressions"?: number,"page"?: string,"position"?: number,"query"?: string }
                  Relationships: []
                  }, "seo_settings": {
                  Row: { "ai_prompt": string | null,"enabled": boolean,"id": number,"max_products_per_run": number,"monthly_ai_budget_eur": number,"openrouter_model": string,"updated_at": string,"updated_by": string | null }
                  Insert: { "ai_prompt"?: string | null,"enabled"?: boolean,"id"?: number,"max_products_per_run"?: number,"monthly_ai_budget_eur"?: number,"openrouter_model"?: string,"updated_at"?: string,"updated_by"?: string | null }
                  Update: { "ai_prompt"?: string | null,"enabled"?: boolean,"id"?: number,"max_products_per_run"?: number,"monthly_ai_budget_eur"?: number,"openrouter_model"?: string,"updated_at"?: string,"updated_by"?: string | null }
                  Relationships: []
                  },
                "eric_settings": {
                  Row: { "public_chat_model": string | null,"public_instructions": string,"public_greeting": string,"public_suggestions": (string)[], "public_suggestions_enabled": boolean,"public_allowed_tools": (string)[],"public_messages_per_10min": number,"allowed_tools": (string)[],"assistant_name": string,"chat_model": string,"search_model": string | null,"cost_per_minute_eur": number,"enabled": boolean,"id": number,"instructions": string,"language_code": string,"max_session_minutes": number,"max_sessions_per_day": number,"model": string,"monthly_budget_eur": number,"show_on_site": boolean,"show_transcript": boolean,"updated_at": string,"updated_by": string | null,"voice": string }
                  Insert: { "public_chat_model"?: string | null,"public_instructions"?: string,"public_greeting"?: string,"public_suggestions"?: (string)[], "public_suggestions_enabled"?: boolean,"public_allowed_tools"?: (string)[],"public_messages_per_10min"?: number,"allowed_tools"?: (string)[],"assistant_name"?: string,"chat_model"?: string,"search_model"?: string | null,"cost_per_minute_eur"?: number,"enabled"?: boolean,"id"?: number,"instructions"?: string,"language_code"?: string,"max_session_minutes"?: number,"max_sessions_per_day"?: number,"model"?: string,"monthly_budget_eur"?: number,"show_on_site"?: boolean,"show_transcript"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"voice"?: string }
                  Update: { "public_chat_model"?: string | null,"public_instructions"?: string,"public_greeting"?: string,"public_suggestions"?: (string)[], "public_suggestions_enabled"?: boolean,"public_allowed_tools"?: (string)[],"public_messages_per_10min"?: number,"allowed_tools"?: (string)[],"assistant_name"?: string,"chat_model"?: string,"search_model"?: string | null,"cost_per_minute_eur"?: number,"enabled"?: boolean,"id"?: number,"instructions"?: string,"language_code"?: string,"max_session_minutes"?: number,"max_sessions_per_day"?: number,"model"?: string,"monthly_budget_eur"?: number,"show_on_site"?: boolean,"show_transcript"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"voice"?: string }
                  Relationships: []
                  },
                "eric_answer_feedback": {
                  Row: { "answer": string,"created_at": string,"id": number,"message_id": string,"pathname": string,"updated_at": string,"vote": "up" | "down" }
                  Insert: { "answer": string,"created_at"?: string,"id"?: never,"message_id": string,"pathname"?: string,"updated_at"?: string,"vote": "up" | "down" }
                  Update: { "answer"?: string,"created_at"?: string,"id"?: never,"message_id"?: string,"pathname"?: string,"updated_at"?: string,"vote"?: "up" | "down" }
                  Relationships: []
                  },
                "eric_sessions": {
                  Row: { "admin_id": string,"duration_seconds": number | null,"end_reason": string | null,"ended_at": string | null,"estimated_cost_eur": number | null,"id": string,"input_tokens": number | null,"max_minutes": number,"mode": string,"model": string,"output_tokens": number | null,"page_path": string,"started_at": string,"title": string | null,"tools_used": (string)[] }
                  Insert: { "admin_id": string,"duration_seconds"?: number | null,"end_reason"?: string | null,"ended_at"?: string | null,"estimated_cost_eur"?: number | null,"id"?: string,"input_tokens"?: number | null,"max_minutes": number,"mode"?: string,"model": string,"output_tokens"?: number | null,"page_path"?: string,"started_at"?: string,"title"?: string | null,"tools_used"?: (string)[] }
                  Update: { "admin_id"?: string,"duration_seconds"?: number | null,"end_reason"?: string | null,"ended_at"?: string | null,"estimated_cost_eur"?: number | null,"id"?: string,"input_tokens"?: number | null,"max_minutes"?: number,"mode"?: string,"model"?: string,"output_tokens"?: number | null,"page_path"?: string,"started_at"?: string,"title"?: string | null,"tools_used"?: (string)[] }
                  Relationships: []
                  },
                "eric_messages": {
                  Row: { "content": string,"created_at": string,"id": string,"kind": string,"session_id": string,"tool_args": Json | null,"tool_name": string | null,"tool_result": Json | null }
                  Insert: { "content"?: string,"created_at"?: string,"id"?: string,"kind": string,"session_id": string,"tool_args"?: Json | null,"tool_name"?: string | null,"tool_result"?: Json | null }
                  Update: { "content"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"session_id"?: string,"tool_args"?: Json | null,"tool_name"?: string | null,"tool_result"?: Json | null }
                  Relationships: [
                    { foreignKeyName: "eric_messages_session_id_fkey", columns: ["session_id"], isOneToOne: false, referencedRelation: "eric_sessions", referencedColumns: ["id"] }
                  ]
                  },
                "eric_action_requests": {
                  Row: { "action_type": string,"approved_by": string | null,"created_at": string,"error": string | null,"executed_at": string | null,"expires_at": string,"id": string,"payload": NonNullable<Json>,"requested_by": string,"result": Json | null,"session_id": string | null,"status": string,"summary": NonNullable<Json> }
                  Insert: { "action_type": string,"approved_by"?: string | null,"created_at"?: string,"error"?: string | null,"executed_at"?: string | null,"expires_at"?: string,"id"?: string,"payload": NonNullable<Json>,"requested_by": string,"result"?: Json | null,"session_id"?: string | null,"status"?: string,"summary": NonNullable<Json> }
                  Update: { "action_type"?: string,"approved_by"?: string | null,"created_at"?: string,"error"?: string | null,"executed_at"?: string | null,"expires_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"requested_by"?: string,"result"?: Json | null,"session_id"?: string | null,"status"?: string,"summary"?: NonNullable<Json> }
                  Relationships: [
                    { foreignKeyName: "eric_action_requests_requested_by_fkey", columns: ["requested_by"], isOneToOne: false, referencedRelation: "profiles", referencedColumns: ["id"] },
                    { foreignKeyName: "eric_action_requests_approved_by_fkey", columns: ["approved_by"], isOneToOne: false, referencedRelation: "profiles", referencedColumns: ["id"] },
                    { foreignKeyName: "eric_action_requests_session_id_fkey", columns: ["session_id"], isOneToOne: false, referencedRelation: "eric_sessions", referencedColumns: ["id"] }
                  ]
                }
                "seo_ai_usage": {
                  Row: { "cost_eur": number,"cost_status": string,"cost_usd": number | null,"created_at": string,"id": string,"input_tokens": number | null,"model": string,"output_tokens": number | null,"product_id": string | null,"run_id": string | null,"usd_to_eur_rate": number | null }
                  Insert: { "cost_eur": number,"cost_status"?: string,"cost_usd"?: number | null,"created_at"?: string,"id"?: string,"input_tokens"?: number | null,"model": string,"output_tokens"?: number | null,"product_id"?: string | null,"run_id"?: string | null,"usd_to_eur_rate"?: number | null }
                  Update: { "cost_eur"?: number,"cost_status"?: string,"cost_usd"?: number | null,"created_at"?: string,"id"?: string,"input_tokens"?: number | null,"model"?: string,"output_tokens"?: number | null,"product_id"?: string | null,"run_id"?: string | null,"usd_to_eur_rate"?: number | null }
                  Relationships: []
                  },
                "profiles": {
                  Row: {
                    "address": string | null,"company": string | null,"created_at": string,"email": string,"first_name": string | null,"id": string,"last_name": string | null,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"company"?: string | null,"created_at"?: string,"email": string,"first_name"?: string | null,"id": string,"last_name"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"company"?: string | null,"created_at"?: string,"email"?: string,"first_name"?: string | null,"id"?: string,"last_name"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quote_items": {
                  Row: {
                    "billed_days": number | null,"created_at": string,"daily_price_cents": number,"days": number,"id": string,"line_total_cents": number | null,"product_id": string | null,"product_name": string,"quantity": number,"quote_request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billed_days"?: number | null,"created_at"?: string,"daily_price_cents": number,"days": number,"id"?: string,"line_total_cents"?: never,"product_id"?: string | null,"product_name": string,"quantity": number,"quote_request_id": string
                  }
                  Update: {
                    "billed_days"?: number | null,"created_at"?: string,"daily_price_cents"?: number,"days"?: number,"id"?: string,"line_total_cents"?: never,"product_id"?: string | null,"product_name"?: string,"quantity"?: number,"quote_request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_items_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: false
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_items_pricing": {
                  Row: {
                    "billed_days": number | null,"created_at": string,"days": number,"id": string,"label": string,"line_total_cents": number | null,"product_id": string | null,"quantity": number,"quote_id": string,"sort_order": number,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billed_days"?: number | null,"created_at"?: string,"days": number,"id"?: string,"label": string,"line_total_cents"?: never,"product_id"?: string | null,"quantity": number,"quote_id": string,"sort_order"?: number,"unit_price_cents": number
                  }
                  Update: {
                    "billed_days"?: number | null,"created_at"?: string,"days"?: number,"id"?: string,"label"?: string,"line_total_cents"?: never,"product_id"?: string | null,"quantity"?: number,"quote_id"?: string,"sort_order"?: number,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_items_pricing_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_items_pricing_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_request_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"quote_request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"quote_request_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"quote_request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_request_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_request_notes_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: false
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_requests": {
                  Row: {
                    "comment": string | null,"created_at": string,"delivery_address": string | null,"delivery_mode": string,"delivery_time": string | null,"return_time": string | null,"access_floor": number | null,"access_lift": string | null,"access_easy": boolean | null,"access_wide_door": boolean | null,"access_stairs": boolean | null,"email": string,"end_date": string,"estimated_total_cents": number,"event_address": string,"event_type": string,"first_name": string,"id": string,"last_name": string,"phone": string,"request_number": string,"start_date": string,"status": Database["public"]['Enums']["quote_request_status"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"delivery_address"?: string | null,"delivery_mode"?: string,"delivery_time"?: string | null,"return_time"?: string | null,"access_floor"?: number | null,"access_lift"?: string | null,"access_easy"?: boolean | null,"access_wide_door"?: boolean | null,"access_stairs"?: boolean | null,"email": string,"end_date": string,"estimated_total_cents"?: number,"event_address": string,"event_type": string,"first_name": string,"id"?: string,"last_name": string,"phone": string,"request_number"?: string,"start_date": string,"status"?: Database["public"]['Enums']["quote_request_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"delivery_address"?: string | null,"delivery_mode"?: string,"delivery_time"?: string | null,"return_time"?: string | null,"access_floor"?: number | null,"access_lift"?: string | null,"access_easy"?: boolean | null,"access_wide_door"?: boolean | null,"access_stairs"?: boolean | null,"email"?: string,"end_date"?: string,"estimated_total_cents"?: number,"event_address"?: string,"event_type"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"phone"?: string,"request_number"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["quote_request_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "conditions": string | null,"created_at": string,"created_by": string | null,"delivery_fee_cents": number,"discount_cents": number,"end_date": string,"extra_fees_cents": number,"extra_fees_label": string | null,"id": string,"issue_date": string,"notes": string | null,"public_token": string,"quote_number": string,"quote_request_id": string,"responded_at": string | null,"sent_at": string | null,"start_date": string,"status": Database["public"]['Enums']["quote_status"],"subtotal_cents": number,"total_cents": number,"updated_at": string,"user_id": string | null,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conditions"?: string | null,"created_at"?: string,"created_by"?: string | null,"delivery_fee_cents"?: number,"discount_cents"?: number,"end_date": string,"extra_fees_cents"?: number,"extra_fees_label"?: string | null,"id"?: string,"issue_date"?: string,"notes"?: string | null,"public_token"?: string,"quote_number"?: string,"quote_request_id": string,"responded_at"?: string | null,"sent_at"?: string | null,"start_date": string,"status"?: Database["public"]['Enums']["quote_status"],"subtotal_cents"?: number,"total_cents"?: number,"updated_at"?: string,"user_id"?: string | null,"valid_until": string
                  }
                  Update: {
                    "conditions"?: string | null,"created_at"?: string,"created_by"?: string | null,"delivery_fee_cents"?: number,"discount_cents"?: number,"end_date"?: string,"extra_fees_cents"?: number,"extra_fees_label"?: string | null,"id"?: string,"issue_date"?: string,"notes"?: string | null,"public_token"?: string,"quote_number"?: string,"quote_request_id"?: string,"responded_at"?: string | null,"sent_at"?: string | null,"start_date"?: string,"status"?: Database["public"]['Enums']["quote_status"],"subtotal_cents"?: number,"total_cents"?: number,"updated_at"?: string,"user_id"?: string | null,"valid_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: false
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rental_items": {
                  Row: {
                    "created_at": string,"id": string,"product_id": string,"quantity": number,"rental_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"product_id": string,"quantity": number,"rental_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"product_id"?: string,"quantity"?: number,"rental_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rental_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rental_items_rental_id_fkey"
      columns: ["rental_id"]
isOneToOne: false
      referencedRelation: "rentals"
      referencedColumns: ["id"]
    }
                  ]
                },"rentals": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"created_by": string | null,"delivered_at": string | null,"delivery_address": string | null,"delivery_mode": string,"end_date": string,"id": string,"notes": string | null,"prepared_at": string | null,"quote_id": string,"quote_request_id": string,"rental_number": string,"returned_at": string | null,"start_date": string,"status": Database["public"]['Enums']["rental_status"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"delivered_at"?: string | null,"delivery_address"?: string | null,"delivery_mode"?: string,"end_date": string,"id"?: string,"notes"?: string | null,"prepared_at"?: string | null,"quote_id": string,"quote_request_id": string,"rental_number"?: string,"returned_at"?: string | null,"start_date": string,"status"?: Database["public"]['Enums']["rental_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"delivered_at"?: string | null,"delivery_address"?: string | null,"delivery_mode"?: string,"end_date"?: string,"id"?: string,"notes"?: string | null,"prepared_at"?: string | null,"quote_id"?: string,"quote_request_id"?: string,"rental_number"?: string,"returned_at"?: string | null,"start_date"?: string,"status"?: Database["public"]['Enums']["rental_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "rentals_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rentals_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: true
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rentals_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: false
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rentals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"note": string | null,"product_id": string,"quantity_delta": number,"reason": Database["public"]['Enums']["stock_movement_reason"],"rental_id": string | null,"stock_after": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"product_id": string,"quantity_delta": number,"reason": Database["public"]['Enums']["stock_movement_reason"],"rental_id"?: string | null,"stock_after"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"product_id"?: string,"quantity_delta"?: number,"reason"?: Database["public"]['Enums']["stock_movement_reason"],"rental_id"?: string | null,"stock_after"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_rental_id_fkey"
      columns: ["rental_id"]
isOneToOne: false
      referencedRelation: "rentals"
      referencedColumns: ["id"]
    }
                  ]
                },"testimonials": {
                  Row: {
                    "author_context": string | null,"author_name": string,"consent_on": string | null,"created_at": string,"id": string,"is_published": boolean,"quote": string,"rating": number | null,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_context"?: string | null,"author_name": string,"consent_on"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"quote": string,"rating"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "author_context"?: string | null,"author_name"?: string,"consent_on"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"quote"?: string,"rating"?: number | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "published_pages": {
                  Row: {
                    "author_name": string | null,"category_name": string | null,"category_slug": string | null,"content": NonNullable<Json>,"id": string,"kind": Database["public"]['Enums']["page_kind"],"published_at": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "claim_eric_action_request": { Args: { "p_id": string }; Returns: Json },
            "complete_eric_action_request": { Args: { "p_id": string,"p_result": Json }; Returns: boolean },
            "fail_eric_action_request": { Args: { "p_error": string,"p_id": string }; Returns: boolean },
            "reject_eric_action_request": { Args: { "p_id": string }; Returns: boolean },
            "eric_create_quote_draft": { Args: { "p_request_id": string }; Returns: string },
            "create_quote_from_request": { Args: { "p_request_id": string }; Returns: string },
            "expire_eric_action_requests": { Args: Record<PropertyKey, never>; Returns: number },
            "confirm_rental":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"get_quote_by_token":
{ Args: { "p_token": string }; Returns: Json
                           },
"reserve_seo_ai_usage":
{ Args: { "p_max_cost_eur": number,"p_model": string,"p_product_id": string,"p_run_id": string }; Returns: string | null
                           },
"finalize_seo_ai_usage":
{ Args: { "p_cost_eur": number,"p_cost_status": string,"p_cost_usd": number | null,"p_input_tokens": number | null,"p_output_tokens": number | null,"p_usage_id": string,"p_usd_to_eur_rate": number | null }; Returns: undefined
                           },
"seo_search_console_pages":
{ Args: { "p_end": string,"p_start": string }; Returns: { "clicks": number,"ctr": number,"impressions": number,"page": string,"position": number }[]
                           },
"seo_search_console_queries":
{ Args: { "p_end": string,"p_start": string }; Returns: { "clicks": number,"ctr": number,"impressions": number,"page": string,"position": number,"query": string }[]
                           },
"make_number":
{ Args: { "prefix": string,"seq": unknown }; Returns: string
                           },
"product_availability":
{ Args: { "p_end": string,"p_product_ids": (string)[],"p_start": string }; Returns: {
              "available": number,"product_id": string,"stock_quantity": number
            }[]
                           },
"respond_to_quote":
{ Args: { "p_accept": boolean,"p_token": string }; Returns: Json
                           },
"save_quote":
{ Args: { "p_header": Json,"p_lines": Json,"p_quote_id": string }; Returns: undefined
                           },
"submit_contact_message":
{ Args: { "p_email": string,"p_message": string,"p_name": string,"p_phone": string }; Returns: string
                           },
"submit_quote_request":
{ Args: { "p_comment": string,"p_delivery_address": string,"p_delivery_mode"?: string,"p_delivery_time"?: string,"p_return_time"?: string,"p_access_floor"?: number,"p_access_lift"?: string,"p_access_easy"?: boolean,"p_access_wide_door"?: boolean,"p_access_stairs"?: boolean,"p_email": string,"p_end_date": string,"p_event_address": string,"p_event_type": string,"p_first_name": string,"p_items": Json,"p_last_name": string,"p_phone": string,"p_start_date": string }; Returns: Json
                           }
          }
          Enums: {
            "notification_status": "pending"|"sent"|"failed"|"skipped","page_kind": "page"|"post","quote_request_status": "pending"|"in_review"|"quoted"|"accepted"|"declined"|"rejected"|"confirmed"|"cancelled","quote_status": "draft"|"sent"|"accepted"|"refused"|"cancelled","rental_status": "confirmed"|"preparing"|"delivered"|"returned"|"closed"|"cancelled","stock_movement_reason": "initial"|"adjustment"|"rental_out"|"rental_return","user_role": "customer"|"admin"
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
            "notification_status": ["pending", "sent", "failed", "skipped"],"page_kind": ["page", "post"],"quote_request_status": ["pending", "in_review", "quoted", "accepted", "declined", "rejected", "confirmed", "cancelled"],"quote_status": ["draft", "sent", "accepted", "refused", "cancelled"],"rental_status": ["confirmed", "preparing", "delivered", "returned", "closed", "cancelled"],"stock_movement_reason": ["initial", "adjustment", "rental_out", "rental_return"],"user_role": ["customer", "admin"]
          }
        }
} as const
