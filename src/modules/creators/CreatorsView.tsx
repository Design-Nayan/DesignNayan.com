"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Creator } from "./creators.types";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}
import { CreatorsHero } from "./components/CreatorsHero";
import { StatementEditorial } from "./components/StatementEditorial";
import { CapabilitiesBento } from "./components/CapabilitiesBento";
import { SmartMatchmaker } from "./components/SmartMatchmaker";
import { CreatorDiscovery } from "./components/CreatorDiscovery";
import { SecondStatement } from "./components/SecondStatement";
import { AgencyGuarantees } from "./components/AgencyGuarantees";
import { CreatorProfileModal } from "./components/CreatorProfileModal";
import Lenis from "lenis";
import { CampaignRosterBar } from "./components/CampaignRosterBar";
import { CampaignBookingModal } from "./components/CampaignBookingModal";
import { CreatorRegistrationModal } from "./components/CreatorRegistrationModal";

import { getCreatorsFromDB, normalizeCreatorsList, clearClientMemoryCache } from "@/lib/db-service";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface CreatorsViewProps {
  initialCreators?: ServerHydratedList<Creator>;
  initialTopCreatorIds?: string[] | null;
}

export function CreatorsView({ initialCreators, initialTopCreatorIds }: CreatorsViewProps = {}) {
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>([]);
  const [quickViewCreator, setQuickViewCreator] = useState<Creator | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [allCreators, setAllCreators] = useState<Creator[]>(() =>
    initialCreators?.status === "ready" ? normalizeCreatorsList(initialCreators.items) : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    initialCreators ? initialCreators.status : "loading"
  );
  const lenisRef = React.useRef<Lenis | null>(null);
  const statusRef = useRef<CatalogLoadStatus>(status);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!initialCreators) return;
    if (initialCreators.status === "ready") {
      setAllCreators(normalizeCreatorsList(initialCreators.items));
      setStatus("ready");
    } else if (statusRef.current !== "ready") {
      setStatus("error");
    }
  }, [initialCreators]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setStatus("loading");
    }
    getCreatorsFromDB()
      .then((dbData) => {
        if (reqId !== requestIdRef.current) return;
        if (dbData !== null) {
          setAllCreators(normalizeCreatorsList(dbData));
          setStatus("ready");
        } else if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return;
        if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
      });
  }, []);

  useEffect(() => {
    if (!initialCreators) {
      fetchLatest({ background: false });
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== CATALOG_CACHE_VERSION_KEY || !e.newValue) return;
      if (e.newValue === lastCacheTokenRef.current) return;
      lastCacheTokenRef.current = e.newValue;
      fetchLatest({ background: true, forceRefresh: true });
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      requestIdRef.current += 1;
      window.removeEventListener("storage", handleStorage);
    };
  }, [initialCreators, fetchLatest]);

  useEffect(() => {
    // Initialize Lenis smooth scrolling instance
    const lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.05,
      touchMultiplier: 1.2,
      infinite: false,
    });

    lenisRef.current = lenis;

    // Sync scroll events with ScrollTrigger
    lenis.on("scroll", ScrollTrigger.update);

    // Bind Lenis animation frame step to GSAP ticker
    const tickerUpdate = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerUpdate);
    gsap.ticker.lagSmoothing(0);

    // Refresh triggers once layout dimensions have settled
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 200);

    return () => {
      clearTimeout(timer);
      gsap.ticker.remove(tickerUpdate);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause Lenis scrolling when modals are open to prevent background scrolling
  useEffect(() => {
    if (isBookingOpen || quickViewCreator !== null || isRegisterOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [isBookingOpen, quickViewCreator, isRegisterOpen]);

  // Selected creators objects
  const selectedCreators = allCreators.filter((c) =>
    selectedCreatorIds.includes(c.id)
  );

  const handleToggleSelect = (creator: Creator) => {
    setSelectedCreatorIds((prev) =>
      prev.includes(creator.id)
        ? prev.filter((id) => id !== creator.id)
        : [...prev, creator.id]
    );
  };

  const handleAddRoster = (matched: Creator[]) => {
    const newIds = matched.map((c) => c.id);
    setSelectedCreatorIds((prev) => Array.from(new Set([...prev, ...newIds])));
  };

  const handleRemoveCreator = (creatorId: string) => {
    setSelectedCreatorIds((prev) => prev.filter((id) => id !== creatorId));
  };

  const handleClearAll = () => {
    setSelectedCreatorIds([]);
  };

  const scrollToDirectory = () => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo("#creator-directory", { duration: 1.2 });
    } else {
      const el = document.getElementById("creator-directory");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-neutral-900 selection:bg-red-600 selection:text-white">
      {/* 1. Hero Section (Moody Obsidian & Crimson Inspired by Reference) */}
      <CreatorsHero
        activeCreatorsCount={allCreators.length}
        onExploreClick={scrollToDirectory}
        onBookClick={() => setIsBookingOpen(true)}
        onRegisterClick={() => setIsRegisterOpen(true)}
      />

      {/* 2. Editorial Statement + 3-Portrait Row (Inspired by Reference Section 2) */}
      {status === "error" && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-neutral-950">Unable to load the live creator roster right now.</p>
                <p className="text-xs text-neutral-600">Please check your connection and try again.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchLatest({ background: false, forceRefresh: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      <StatementEditorial
        creators={allCreators}
        initialTopCreatorIds={initialTopCreatorIds}
        onSelectCreator={(creator) => setQuickViewCreator(creator)}
      />

      {/* 3. Capabilities Bento Showcase: Narrow Dark Strip */}
      <CapabilitiesBento
        onSelectCategory={() => scrollToDirectory()}
      />

      {/* 4. Complete Creator Discovery Facility (Search, Filters, Sort, Creator Cards) */}
      <CreatorDiscovery
        creators={allCreators}
        selectedCreatorIds={selectedCreatorIds}
        onToggleSelect={handleToggleSelect}
        onQuickView={(creator) => setQuickViewCreator(creator)}
        onOpenCampaign={() => setIsBookingOpen(true)}
      />

      {/* 5. Interactive Client Matchmaker: In-page Section */}
      <SmartMatchmaker
        creators={allCreators}
        selectedCreatorIds={selectedCreatorIds}
        onToggleSelect={handleToggleSelect}
        onSelectCreator={(creator) => setQuickViewCreator(creator)}
        onAddRoster={handleAddRoster}
      />

      {/* 6. Second Statement + Infinite Moving Video Carousel */}
      <SecondStatement
        creators={allCreators}
        onSelectCreator={(creator) => setQuickViewCreator(creator)}
        onExploreRoster={scrollToDirectory}
        onBookRoster={() => setIsBookingOpen(true)}
      />

      {/* 7. Agency Guarantees & Escrow Confidence + Creator Recruitment Banner */}
      <AgencyGuarantees
        onOpenBooking={() => setIsBookingOpen(true)}
        onOpenCreatorRegister={() => setIsRegisterOpen(true)}
      />

      {/* 8. Floating Campaign Shortlist Dock (Appears when 1+ creators selected) */}
      <CampaignRosterBar
        selectedCreators={selectedCreators}
        onOpenBooking={() => setIsBookingOpen(true)}
        onClearAll={handleClearAll}
      />

      {/* 9. Creator Quick View & Showreel Modal */}
      <CreatorProfileModal
        creator={
          quickViewCreator
            ? (allCreators.find((c) => c.id === quickViewCreator.id) || quickViewCreator)
            : null
        }
        isSelected={
          quickViewCreator
            ? selectedCreatorIds.includes(quickViewCreator.id)
            : false
        }
        onClose={() => setQuickViewCreator(null)}
        onToggleSelect={handleToggleSelect}
        onBookDirect={(creator) => {
          if (!selectedCreatorIds.includes(creator.id)) {
            setSelectedCreatorIds((prev) => [...prev, creator.id]);
          }
          setIsBookingOpen(true);
        }}
      />

      {/* 10. Agency Campaign Booking Modal */}
      <CampaignBookingModal
        isOpen={isBookingOpen}
        selectedCreators={selectedCreators}
        onClose={() => setIsBookingOpen(false)}
        onRemoveCreator={handleRemoveCreator}
        onClearAll={handleClearAll}
      />

      {/* 11. Creator Roster Registration Modal */}
      <CreatorRegistrationModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
      />
    </div>
  );
}
