import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface CommunityReview {
  id: string;
  movie_id: number;
  handle: string;
  rating: number;
  content: string;
  created_at: string;
}

export async function getMovieReviews(movieId: number): Promise<CommunityReview[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("movie_id", movieId)
    .order("created_at", { ascending: false });

  if (error) {
    console.warn("Supabase fetch error:", error.message, error.code, error.details);
    return [];
  }
  return data || [];
}

export async function postMovieReview(review: {
  movie_id: number;
  handle: string;
  rating: number;
  content: string;
}): Promise<CommunityReview | null> {
  const { data, error } = await supabase
    .from("reviews")
    .insert([review])
    .select()
    .single();

  if (error) {
    console.warn("Supabase insert error:", error.message, error.code, error.details);
    alert(`Could not post review: ${error.message || "Check Supabase URL/Key in .env.local"}`);
    return null;
  }
  return data;
}