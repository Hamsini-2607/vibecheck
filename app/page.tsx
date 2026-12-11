"use client";

import React, { useEffect, useState } from "react";
import {
  Search, Bookmark, Check, Star, Film, Sparkles, X, Flame, Lightbulb, Send
} from "lucide-react";
import {
  getTrendingMovies,
  searchMovies,
  getMoviesByVibe,
  getMovieDetails,
  getSmartRecommendations,
  TMDB_IMG,
  MovieSummary,
  MovieDetails,
  SmartRecommendation,
} from "@/lib/tmdb";
import {
  getMovieReviews,
  postMovieReview,
  CommunityReview,
} from "@/lib/supabase";

const VIBES = [
  { id: "trending", label: "🔥 Trending Today", genres: "" },
  { id: "romcom", label: "💌 Rom-Com Gold", genres: "10749,35" },
  { id: "existential", label: "🌙 2AM Existential", genres: "878,18" },
  { id: "chaos", label: "⚡ Brain-Off Chaos", genres: "28,12" },
  { id: "thriller", label: "🔪 Unhinged Thriller", genres: "53,9648" },
];

export default function VibeCheckApp() {
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [activeVibe, setActiveVibe] = useState("trending");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [queue, setQueue] = useState<MovieSummary[]>([]);
  const [watchedIds, setWatchedIds] = useState<number[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<MovieDetails | null>(null);
  const [modalRecs, setModalRecs] = useState<SmartRecommendation[]>([]);

  const [recSeed, setRecSeed] = useState<MovieDetails | null>(null);
  const [smartRecs, setSmartRecs] = useState<SmartRecommendation[]>([]);
  const [tab, setTab] = useState<"discover" | "queue">("discover");

  // Live Supabase community reviews state
  const [communityReviews, setCommunityReviews] = useState<CommunityReview[]>([]);
  const [reviewHandle, setReviewHandle] = useState("@you");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [postingReview, setPostingReview] = useState(false);

  useEffect(() => {
    const savedQueue = localStorage.getItem("vc_queue");
    const savedWatched = localStorage.getItem("vc_watched");
    if (savedQueue) setQueue(JSON.parse(savedQueue));
    if (savedWatched) setWatchedIds(JSON.parse(savedWatched));
  }, []);

  useEffect(() => {
    localStorage.setItem("vc_queue", JSON.stringify(queue));
  }, [queue]);

  useEffect(() => {
    localStorage.setItem("vc_watched", JSON.stringify(watchedIds));
  }, [watchedIds]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (query.trim().length > 1) {
          setMovies(await searchMovies(query));
        } else {
          const vibe = VIBES.find((v) => v.id === activeVibe);
          setMovies(
            vibe?.genres ? await getMoviesByVibe(vibe.genres) : await getTrendingMovies()
          );
        }
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, activeVibe]);

  async function triggerSmartRecs(movieId: number) {
    const seed = await getMovieDetails(movieId);
    const recs = await getSmartRecommendations(seed);
    setRecSeed(seed);
    setSmartRecs(recs);
  }

  function toggleQueue(movie: MovieSummary) {
    const exists = queue.some((m) => m.id === movie.id);
    if (exists) {
      setQueue(queue.filter((m) => m.id !== movie.id));
    } else {
      setQueue([movie, ...queue]);
      triggerSmartRecs(movie.id);
    }
  }

  function toggleWatched(movie: MovieSummary) {
    const isWatched = watchedIds.includes(movie.id);
    if (isWatched) {
      setWatchedIds(watchedIds.filter((id) => id !== movie.id));
    } else {
      setWatchedIds([...watchedIds, movie.id]);
      triggerSmartRecs(movie.id);
    }
  }

  async function openModal(id: number) {
    const [details, liveReviews] = await Promise.all([
      getMovieDetails(id),
      getMovieReviews(id),
    ]);
    setSelectedMovie(details);
    setCommunityReviews(liveReviews);

    const recs = await getSmartRecommendations(details);
    setModalRecs(recs);
    setRecSeed(details);
    setSmartRecs(recs);
  }

  async function handlePostReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMovie || !reviewText.trim() || postingReview) return;
    setPostingReview(true);

    const saved = await postMovieReview({
      movie_id: selectedMovie.id,
      handle: reviewHandle.startsWith("@") ? reviewHandle : `@${reviewHandle}`,
      rating: reviewRating,
      content: reviewText.trim(),
    });

    if (saved) {
      setCommunityReviews([saved, ...communityReviews]);
      setReviewText("");
    }
    setPostingReview(false);
  }

  return (
    <div className="min-h-screen pb-24 bg-[#F2F0EA] text-[#1A1A1A]">
      {/* Powder Teal Header */}
      <header className="sticky top-0 z-30 bg-[#A8D5E3] border-b-2 border-[#1A1A1A] px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-black text-xl tracking-tight">
            <span className="bg-[#FF78AC] border-2 border-[#1A1A1A] p-1.5 rounded-xl">
              <Film className="w-5 h-5" />
            </span>
            VIBECHECK
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any movie (e.g. Leap Year, Dune)..."
              className="w-full pl-9 pr-8 py-1.5 rounded-full bg-white border-2 border-[#1A1A1A] text-sm font-medium focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Bubblegum Pink Hero Strip */}
      <section className="bg-[#FF78AC] border-b-2 border-[#1A1A1A] px-4 py-5">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Cinema curated by your exact mood.
            </h1>
            <p className="text-sm font-semibold opacity-90">
              Click, queue, or watch any film to unlock director, cast & genre matches.
            </p>
          </div>
          <button
            onClick={() => setTab(tab === "discover" ? "queue" : "discover")}
            className="self-start sm:self-auto bg-[#A8D5E3] border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider"
          >
            {tab === "discover" ? `My Queue (${queue.length})` : "Back to Discover"}
          </button>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {/* Smart Recommendation Shelf */}
        {recSeed && smartRecs.length > 0 && (
          <section className="bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-black text-sm sm:text-base flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FF78AC]" />
                Because you checked out{" "}
                <span className="underline decoration-[#FF78AC] decoration-2">
                  {recSeed.title}
                </span>
              </h2>
              <button onClick={() => setRecSeed(null)} className="text-xs font-bold opacity-60">
                Hide
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {smartRecs.map(({ movie, badges }) => (
                <div
                  key={movie.id}
                  onClick={() => openModal(movie.id)}
                  className="cursor-pointer group bg-[#F2F0EA] border-2 border-[#1A1A1A] rounded-xl overflow-hidden flex flex-col"
                >
                  <img
                    src={movie.poster_path ? `${TMDB_IMG}${movie.poster_path}` : "/placeholder.png"}
                    alt={movie.title}
                    className="w-full aspect-[2/3] object-cover"
                  />
                  <div className="p-2 flex-1 flex flex-col justify-between gap-1">
                    <p className="font-bold text-xs line-clamp-1">{movie.title}</p>
                    <div className="flex flex-wrap gap-1">
                      {badges.slice(0, 2).map((b, i) => (
                        <span
                          key={i}
                          className="text-[10px] font-bold bg-[#A8D5E3] border border-[#1A1A1A] px-1.5 py-0.5 rounded-md leading-tight"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Vibe Filter Pills */}
        {tab === "discover" && !query && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {VIBES.map((v) => (
              <button
                key={v.id}
                onClick={() => setActiveVibe(v.id)}
                className={`whitespace-nowrap px-4 py-2 rounded-full border-2 border-[#1A1A1A] text-xs font-black transition ${
                  activeVibe === v.id
                    ? "bg-[#FF78AC] shadow-[2px_2px_0px_#1A1A1A]"
                    : "bg-white hover:bg-[#A8D5E3]/40"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}

        {/* Poster Grid */}
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {(tab === "queue" ? queue : movies).map((movie) => {
              const inQueue = queue.some((m) => m.id === movie.id);
              const isWatched = watchedIds.includes(movie.id);

              return (
                <article
                  key={movie.id}
                  className="bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div
                    onClick={() => openModal(movie.id)}
                    className="relative aspect-[2/3] bg-[#A8D5E3]/30 cursor-pointer"
                  >
                    {movie.poster_path ? (
                      <img
                        src={`${TMDB_IMG}${movie.poster_path}`}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-4 text-center font-black text-sm">
                        {movie.title}
                      </div>
                    )}
                    <span className="absolute top-2 left-2 bg-[#FF78AC] border border-[#1A1A1A] px-2 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1">
                      <Star className="w-3 h-3 fill-current" />
                      {movie.vote_average.toFixed(1)}
                    </span>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div onClick={() => openModal(movie.id)} className="cursor-pointer">
                      <h3 className="font-black text-sm line-clamp-1">{movie.title}</h3>
                      <p className="text-xs font-semibold opacity-60">
                        {movie.release_date?.slice(0, 4) || "TBA"}
                      </p>
                    </div>

                    <div className="flex gap-1.5 pt-1">
                      <button
                        onClick={() => toggleQueue(movie)}
                        className={`flex-1 py-1.5 rounded-xl border-2 border-[#1A1A1A] text-xs font-black flex items-center justify-center gap-1 ${
                          inQueue ? "bg-[#A8D5E3]" : "bg-[#F2F0EA]"
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        {inQueue ? "Queued" : "Queue"}
                      </button>
                      <button
                        onClick={() => toggleWatched(movie)}
                        title="Mark Watched"
                        className={`px-2.5 py-1.5 rounded-xl border-2 border-[#1A1A1A] text-xs font-black ${
                          isWatched ? "bg-[#FF78AC]" : "bg-white"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {loading && <p className="text-center font-bold py-10">Loading movies...</p>}
        </section>
      </main>

      {/* Movie Detail Modal */}
      {selectedMovie && (
        <div
          onClick={() => setSelectedMovie(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#F2F0EA] border-t-2 sm:border-2 border-[#1A1A1A] w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-5"
          >
            <div className="flex justify-between items-start gap-3">
              <div>
                <h2 className="text-2xl font-black">{selectedMovie.title}</h2>
                <p className="text-xs font-bold opacity-70">
                  {selectedMovie.release_date?.slice(0, 4)} • {selectedMovie.runtime} min • Directed by{" "}
                  {selectedMovie.credits.crew.find((c) => c.job === "Director")?.name || "Unknown"}
                </p>
              </div>
              <button
                onClick={() => setSelectedMovie(null)}
                className="bg-white border-2 border-[#1A1A1A] p-1.5 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-4">
              {selectedMovie.poster_path && (
                <img
                  src={`${TMDB_IMG}${selectedMovie.poster_path}`}
                  alt={selectedMovie.title}
                  className="w-28 sm:w-36 rounded-2xl border-2 border-[#1A1A1A] object-cover"
                />
              )}
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap gap-1.5">
                  {selectedMovie.genres.map((g) => (
                    <span
                      key={g.id}
                      className="bg-[#A8D5E3] border border-[#1A1A1A] px-2.5 py-0.5 rounded-full text-xs font-bold"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
                <p className="text-sm leading-relaxed">{selectedMovie.overview}</p>
              </div>
            </div>

            {/* Fun Facts & Behind-the-Scenes */}
            {selectedMovie.funFacts && selectedMovie.funFacts.length > 0 && (
              <div className="bg-[#A8D5E3] border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] rounded-2xl p-4 space-y-2">
                <h4 className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4" />
                  Wait, No Way! // Film Trivia & Context
                </h4>
                <ul className="space-y-1.5 text-xs font-medium list-disc pl-4">
                  {selectedMovie.funFacts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Top Cast */}
            <div>
              <h4 className="font-black text-xs uppercase tracking-wider mb-2">Top Cast</h4>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {selectedMovie.credits.cast.slice(0, 8).map((actor) => (
                  <div
                    key={actor.id}
                    className="min-w-[110px] bg-white border-2 border-[#1A1A1A] rounded-xl p-2 text-xs"
                  >
                    <p className="font-black line-clamp-1">{actor.name}</p>
                    <p className="opacity-60 line-clamp-1">{actor.character}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Related Movies by Director, Cast & Genre */}
            {modalRecs.length > 0 && (
              <div>
                <h4 className="font-black text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF78AC]" />
                  More Like This (Director, Cast & Genre Matches)
                </h4>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {modalRecs.map(({ movie, badges }) => (
                    <div
                      key={movie.id}
                      onClick={() => openModal(movie.id)}
                      className="min-w-[130px] max-w-[130px] cursor-pointer bg-white border-2 border-[#1A1A1A] rounded-xl overflow-hidden flex flex-col"
                    >
                      <img
                        src={`${TMDB_IMG}${movie.poster_path}`}
                        alt={movie.title}
                        className="w-full aspect-[2/3] object-cover"
                      />
                      <div className="p-2 space-y-1">
                        <p className="font-black text-[11px] line-clamp-1">{movie.title}</p>
                        <div className="flex flex-wrap gap-1">
                          {badges.slice(0, 2).map((b, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] font-bold bg-[#A8D5E3] border border-[#1A1A1A] px-1.5 py-0.5 rounded leading-tight"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Write Your Own Live Supabase Review Composer */}
            <form
              onSubmit={handlePostReview}
              className="bg-white border-2 border-[#1A1A1A] rounded-2xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-black text-xs uppercase tracking-wider">
                  ✍️ Drop Your Take
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={reviewHandle}
                    onChange={(e) => setReviewHandle(e.target.value)}
                    className="w-24 text-xs font-bold px-2 py-1 rounded-lg border border-[#1A1A1A] bg-[#F2F0EA]"
                    placeholder="@handle"
                  />
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="text-xs font-black px-2 py-1 rounded-lg border border-[#1A1A1A] bg-[#FF78AC]"
                  >
                    <option value={5}>★★★★★ (5)</option>
                    <option value={4.5}>★★★★½ (4.5)</option>
                    <option value={4}>★★★★ (4)</option>
                    <option value={3}>★★★ (3)</option>
                    <option value={2}>★★ (2)</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Write a mini review or hot take..."
                  className="flex-1 text-xs px-3 py-2 rounded-xl border-2 border-[#1A1A1A] bg-[#F2F0EA] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingReview}
                  className="bg-[#FF78AC] border-2 border-[#1A1A1A] px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {postingReview ? "Posting..." : "Post"}
                </button>
              </div>
            </form>

            {/* All Reviews (Live VibeCheck Community + TMDB) */}
            <div>
              <h4 className="font-black text-xs uppercase tracking-wider mb-2">
                Reviews & Community Takes ({communityReviews.length + selectedMovie.reviews.results.length})
              </h4>
              <div className="space-y-2">
                {communityReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-[#FF78AC]/25 border-2 border-[#1A1A1A] rounded-xl p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-black">
                      <span>
                        {rev.handle} • <span className="text-[#FF78AC]">VibeCheck Community</span>
                      </span>
                      <span>⭐ {rev.rating}/5</span>
                    </div>
                    <p>{rev.content}</p>
                  </div>
                ))}

                {selectedMovie.reviews.results.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-white border-2 border-[#1A1A1A] rounded-xl p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-black">
                      <span>@{rev.author} • <span className="opacity-60">TMDB Reviewer</span></span>
                      {rev.author_details.rating && <span>⭐ {rev.author_details.rating}/10</span>}
                    </div>
                    <p className="line-clamp-4 opacity-85">{rev.content}</p>
                  </div>
                ))}

                {communityReviews.length === 0 && selectedMovie.reviews.results.length === 0 && (
                  <p className="text-xs opacity-60">
                    No reviews yet—be the first to drop your take above!
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#A8D5E3] border-t-2 border-[#1A1A1A] py-2 px-6 flex justify-around sm:hidden">
        <button
          onClick={() => setTab("discover")}
          className={`flex flex-col items-center text-xs font-black ${
            tab === "discover" ? "text-[#1A1A1A]" : "opacity-60"
          }`}
        >
          <Flame className="w-5 h-5" />
          Discover
        </button>
        <button
          onClick={() => setTab("queue")}
          className={`flex flex-col items-center text-xs font-black ${
            tab === "queue" ? "text-[#1A1A1A]" : "opacity-60"
          }`}
        >
          <Bookmark className="w-5 h-5" />
          Queue ({queue.length})
        </button>
      </nav>
    </div>
  );
}