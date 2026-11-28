export interface Pending {
  id: string;
  scholarship_id: string;
  reason: string;
  created_at: string;
  confidence: Record<string, number>;
  payload: {
    kind?: "cycle" | "new_scholarship";
    intake_year?: number; deadline?: string; opens_on?: string; majors?: string[];
    name?: string; provider?: string; host_country?: string; levels?: string[]; fields?: string[]; funding?: "full" | "partial";
    description?: string; apply_url?: string;
    evidence_quotes?: Record<string, string>; source_url?: string;
    /** Set the first time an admin edits: what the crawler proposed, kept for audit. */
    crawler_original?: Record<string, unknown>;
    /** The fields an admin changed from the crawler's proposal. */
    edited_fields?: string[];
  };
  scholarships: { name: string; apply_url: string } | null;
}
export interface Report { id: string; scholarship_id: string; message: string; created_at: string; scholarships: { name: string } | null }
export interface Suggestion { id: string; url: string; note: string | null; created_at: string }
export interface Source { id: string; label: string; url: string; health: string; fail_count: number }
