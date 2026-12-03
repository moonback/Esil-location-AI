import type { Database } from "@/types/database";

type WebVitalsRow = {
  id: number;
  metric_id: string;
  metric_name: "LCP" | "INP" | "CLS" | "FCP" | "TTFB";
  metric_value: number;
  metric_delta: number;
  rating: "good" | "needs-improvement" | "poor";
  pathname: string;
  device: "mobile" | "tablet" | "desktop";
  navigation_type: string;
  created_at: string;
};

type WebVitalsInsert = Omit<WebVitalsRow, "id" | "created_at"> & {
  id?: never;
  created_at?: string;
};

export type WebVitalsDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      seo_web_vitals: {
        Row: WebVitalsRow;
        Insert: WebVitalsInsert;
        Update: Partial<WebVitalsInsert>;
        Relationships: [];
      };
    };
  };
};

export type WebVitalName = WebVitalsRow["metric_name"];
export type WebVitalRating = WebVitalsRow["rating"];
