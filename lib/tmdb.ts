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

export interface SmartRecommendation {
  movie: MovieSummary;
  badges: string[];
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

    return summaryData.extract
      .split(". ")
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 35 && s.length < 240)
      .slice(0, 3)
      .map((s: string) => (s.endsWith(".") ? s : `${s}.`));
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

export async function getSmartRecommendations(seed: MovieDetails): Promise<SmartRecommendation[]> {
  const director = seed.credits?.crew?.find((c) => c.job === "Director");
  const lead1 = seed.credits?.cast?.[0];
  const lead2 = seed.credits?.cast?.[1];
  const topGenres = seed.genres?.slice(0, 2) || [];

  const [dirData, cast1Data, cast2Data, genreData] = await Promise.all([
    director
      ? fetch(`${TMDB_BASE}/discover/movie?with_crew=${director.id}&sort_by=popularity.desc`, {
          headers: headers(),
        }).then((r) => r.json())
      : Promise.resolve({ results: [] }),
    lead1
      ? fetch(`${TMDB_BASE}/discover/movie?with_cast=${lead1.id}&sort_by=popularity.desc`, {
          headers: headers(),
        }).then((r) => r.json())
      : Promise.resolve({ results: [] }),
    lead2
      ? fetch(`${TMDB_BASE}/discover/movie?with_cast=${lead2.id}&sort_by=popularity.desc`, {
          headers: headers(),
        }).then((r) => r.json())
      : Promise.resolve({ results: [] }),
    topGenres.length
      ? fetch(
          `${TMDB_BASE}/discover/movie?with_genres=${topGenres
            .map((g) => g.id)
            .join(",")}&sort_by=popularity.desc&vote_count.gte=200`,
          { headers: headers() }
        ).then((r) => r.json())
      : Promise.resolve({ results: [] }),
  ]);

  const map = new Map<number, SmartRecommendation>();

  const addMovies = (list: MovieSummary[], badge: string) => {
    for (const m of list || []) {
      if (m.id === seed.id || !m.poster_path) continue;
      if (!map.has(m.id)) {
        map.set(m.id, { movie: m, badges: [badge] });
      } else {
        const existing = map.get(m.id)!;
        if (!existing.badges.includes(badge)) {
          existing.badges.push(badge);
        }
      }
    }
  };

  if (director) addMovies(dirData.results?.slice(0, 4), `🎬 Same Director: ${director.name}`);
  if (lead1) addMovies(cast1Data.results?.slice(0, 4), `🎭 Starring ${lead1.name}`);
  if (lead2) addMovies(cast2Data.results?.slice(0, 3), `🎭 Starring ${lead2.name}`);
  if (topGenres.length) {
    addMovies(
      genreData.results?.slice(0, 4),
      `🎞️ ${topGenres.map((g) => g.name).join(" • ")}`
    );
  }

  // Sort movies matching multiple criteria (e.g., same director + same actor) to the front
  return Array.from(map.values())
    .sort((a, b) => b.badges.length - a.badges.length)
    .slice(0, 6);
}