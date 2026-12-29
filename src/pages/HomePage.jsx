import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AppLayout from "@/components/AppLayout";
import { isKidsMode, PROFILES_EVENT } from "@/lib/profiles";
import SEO from "@/components/SEO";
import HeroBanner from "@/components/dulo/HeroBanner";
import HomeRows from "@/components/home/HomeRows";
import KidsRows from "@/components/home/KidsRows";
import AdSlot from "@/components/ads/AdSlot";
import { useTrendingMovies, useTrendingTv } from "@/hooks/useTmdb";
import { Kids } from "@/lib/tmdb";

const HomePage = () => {
  const trendingMovies = useTrendingMovies();
  const trendingTv = useTrendingTv();
  // Switching profile reloads Home in place, even when Home is already open.
  const [kids, setKids] = useState(isKidsMode);
  useEffect(() => {
    const sync = () => setKids(isKidsMode());
    window.addEventListener(PROFILES_EVENT, sync);
    return () => window.removeEventListener(PROFILES_EVENT, sync);
  }, []);

  // The hero follows the profile: family picks for a kids profile, the usual
  // trending titles for everyone else — and back again when switching.
  const kidsPicks = useQuery({
    queryKey: ["kids", "home-hero"],
    queryFn: async () => {
      const [shows, movies] = await Promise.all([Kids.popular(), Kids.movies("PG")]);
      return [...shows.slice(0, 3), ...movies.slice(0, 3)];
    },
    enabled: kids,
    staleTime: 1000 * 60 * 30,
  });

  const heroItems = useMemo(() => {
    if (kids) return kidsPicks.data || [];
    return [
      ...(trendingMovies.data || []).slice(0, 4),
      ...(trendingTv.data || []).slice(0, 2),
    ];
  }, [kids, kidsPicks.data, trendingMovies.data, trendingTv.data]);

  return (
    <AppLayout>
      <SEO
        title="Cinider – Stream Movies, TV & Live Channels"
        description="Stream trending movies, series, anime and live TV channels on Cinider. No subscription, no sign-up."
      />

      <HeroBanner items={heroItems} isLoading={kids ? kidsPicks.isLoading : trendingMovies.isLoading} />

      <AdSlot slot="home-top" />

      {kids ? <KidsRows /> : <HomeRows />}
    </AppLayout>
  );
};

export default HomePage;