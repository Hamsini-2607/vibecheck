const TMDB_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMG = "https://image.tmdb.org/t/p/w500";
export const TMDB_BACKDROP = "https://image.tmdb.org/t/p/w1280";

const headers = () => ({
  accept: "application/json",
  Authorization: `Bearer ${process.env.NEXT_PUBLIC_TMDB_READ_TOKEN}`,
});

export interface MovieSummary {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  genre_ids: number[];
  overview: string;
}

export interface MovieDetails extends MovieSummary {
  runtime: number;
  tagline: string;
  genres: { id: number; name: string }[];
  credits: {
    cast: { id: number; name: string; character: string; profile_path: string | null }[];
    crew: { id: number; name: string; job: string }[];
  };
  reviews: {
    results: {
      id: string;
      author: string;
      content: string;
      created_at: string;
      author_details: { rating: number | null };
    }[];
  };
  recommendations: {
    results: MovieSummary[];
  };
  videos: {
    results: { key: string; site: string; type: string }[];
  };
  funFacts?: string[];
}

export async function getTrendingMovies(): Promise<MovieSummary[]> {
  const res = await fetch(`${TMDB_BASE}/trending/movie/day?language=en-US`, { headers: headers() });
  const data = await res.json();
  return data.results || [];
}

export async function searchMovies(query: string): Promise<MovieSummary[]> {
  const clean = query.trim();
  if (!clean) return getTrendingMovies();
  const res = await fetch(
    `${TMDB_BASE}/search/movie?query=${encodeURIComponent(clean)}&include_adult=false&language=en-US&page=1`,
    { headers: headers() }
  );
  const data = await res.json();
  return data.results || [];
}

export async function getMoviesByVibe(genreIds: string): Promise<MovieSummary[]> {
  const res = await fetch(
    `${TMDB_BASE}/discover/movie?with_genres=${genreIds}&sort_by=popularity.desc&vote_count.gte=150`,
    { headers: headers() }
  );
  const data = await res.json();
  return data.results || [];
}

async function fetchWikipediaFunFacts(title: string, year?: string): Promise<string[]> {
  try {
    const query = year ? `${title} (${year} film)` : `${title} film`;
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&format=json&origin=*`
    );
    const searchData = await searchRes.json();
    const pageTitle = searchData?.query?.search?.[0]?.title;
    if (!pageTitle) return [];

    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`
    );
    const summaryData = await summaryRes.json();
    if (!summaryData?.extract) return [];

    // Split Wikipedia extract into crisp bite-sized trivia sentences
    const sentences = summaryData.extract
      .split(". ")
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 35 && s.length < 240)
      .slice(0, 3)
      .map((s: string) => (s.endsWith(".") ? s : `${s}.`));

    return sentences;
  } catch {
    return [];
  }
}

export async function getMovieDetails(id: number): Promise<MovieDetails> {
  const res = await fetch(
    `${TMDB_BASE}/movie/${id}?append_to_response=credits,reviews,recommendations,videos&language=en-US`,
    { headers: headers() }
  );
  const movie: MovieDetails = await res.json();
  const year = movie.release_date?.slice(0, 4);
  movie.funFacts = await fetchWikipediaFunFacts(movie.title, year);
  return movie;
}

export function getConnectionBadges(seed: MovieDetails, candidate: MovieDetails): string[] {
  const badges: string[] = [];
  const seedDirector = seed.credits.crew.find((c) => c.job === "Director");
  const candDirector = candidate.credits.crew.find((c) => c.job === "Director");

  if (seedDirector && candDirector && seedDirector.id === candDirector.id) {
    badges.push(`🎬 Same Director: ${seedDirector.name}`);
  }

  const seedCastIds = new Set(seed.credits.cast.slice(0, 6).map((a) => a.id));
  const sharedActor = candidate.credits.cast.slice(0, 8).find((a) => seedCastIds.has(a.id));
  if (sharedActor) {
    badges.push(`🎭 Same Actor: ${sharedActor.name}`);
  }

  const seedGenres = new Set(seed.genres.map((g) => g.id));
  const sharedGenre = candidate.genres.find((g) => seedGenres.has(g.id));
  if (sharedGenre) {
    badges.push(`🎞️ Same Genre: ${sharedGenre.name}`);
  }

  return badges.length ? badges : ["✨ Similar Vibe"];
}