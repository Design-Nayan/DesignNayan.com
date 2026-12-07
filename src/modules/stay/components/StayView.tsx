"use client";

import React, { useState, useRef, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { 
  Search, 
  MapPin, 
  Star, 
  ArrowRight, 
  Sparkles, 
  Hotel, 
  Home, 
  Building2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  BedDouble,
  Bath,
  Maximize2,
  MessageSquare,
  X,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { 
  stayLocations, 
  StayProperty, 
  RentalProperty 
} from "../data/stay.data";
import { cn } from "@/lib/utils";
import { getStayRentalsFromDB, getStayHotelsFromDB, clearClientMemoryCache } from "@/lib/db-service";
import { formatWhatsAppUrl, subscribeToContactWhatsapp } from "@/lib/whatsapp";
import { siteConfig } from "@/config/site";
import { FullScreenImageViewer } from "@/components/common/FullScreenImageViewer";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface StayViewProps {
  initialRentals?: ServerHydratedList<RentalProperty>;
  initialHotels?: ServerHydratedList<StayProperty>;
}

export function StayView({ initialRentals, initialHotels }: StayViewProps = {}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All Locations");

  // Selected modals for active card preview
  const [selectedRental, setSelectedRental] = useState<RentalProperty | null>(null);
  const [selectedStay, setSelectedStay] = useState<StayProperty | null>(null);
  const [viewerImage, setViewerImage] = useState<{ src: string; alt: string; caption?: string } | null>(null);
  const [whatsappRaw, setWhatsappRaw] = useState<string>(siteConfig.contact.whatsapp);

  React.useEffect(() => {
    return subscribeToContactWhatsapp(setWhatsappRaw);
  }, []);

  const [rentalsList, setRentalsList] = useState<RentalProperty[]>(() =>
    initialRentals?.status === "ready" ? initialRentals.items : []
  );
  const [hotelsList, setHotelsList] = useState<StayProperty[]>(() =>
    initialHotels?.status === "ready" ? initialHotels.items : []
  );
  const [rentalsStatus, setRentalsStatus] = useState<CatalogLoadStatus>(() =>
    initialRentals ? initialRentals.status : "loading"
  );
  const [hotelsStatus, setHotelsStatus] = useState<CatalogLoadStatus>(() =>
    initialHotels ? initialHotels.status : "loading"
  );
  const rentalsStatusRef = useRef<CatalogLoadStatus>(rentalsStatus);
  const hotelsStatusRef = useRef<CatalogLoadStatus>(hotelsStatus);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    rentalsStatusRef.current = rentalsStatus;
  }, [rentalsStatus]);

  useEffect(() => {
    hotelsStatusRef.current = hotelsStatus;
  }, [hotelsStatus]);

  useEffect(() => {
    if (!initialRentals) return;
    if (initialRentals.status === "ready") {
      setRentalsList(initialRentals.items);
      setRentalsStatus("ready");
    } else if (rentalsStatusRef.current !== "ready") {
      setRentalsStatus("error");
    }
  }, [initialRentals]);

  useEffect(() => {
    if (!initialHotels) return;
    if (initialHotels.status === "ready") {
      setHotelsList(initialHotels.items);
      setHotelsStatus("ready");
    } else if (hotelsStatusRef.current !== "ready") {
      setHotelsStatus("error");
    }
  }, [initialHotels]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setRentalsStatus("loading");
      setHotelsStatus("loading");
    }
    Promise.all([getStayRentalsFromDB(), getStayHotelsFromDB()])
      .then(([dbRentals, dbHotels]) => {
        if (reqId !== requestIdRef.current) return;
        if (dbRentals !== null) {
          setRentalsList(dbRentals);
          setRentalsStatus("ready");
        } else if (!options?.background || rentalsStatusRef.current !== "ready") {
          setRentalsStatus("error");
        }
        if (dbHotels !== null) {
          setHotelsList(dbHotels);
          setHotelsStatus("ready");
        } else if (!options?.background || hotelsStatusRef.current !== "ready") {
          setHotelsStatus("error");
        }
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return;
        if (!options?.background || rentalsStatusRef.current !== "ready") {
          setRentalsStatus("error");
        }
        if (!options?.background || hotelsStatusRef.current !== "ready") {
          setHotelsStatus("error");
        }
      });
  }, []);

  React.useEffect(() => {
    if (!initialRentals || !initialHotels) {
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
  }, [initialRentals, initialHotels, fetchLatest]);

  // Ensure horizontal containers always start at the first card on load or updates
  React.useEffect(() => {
    if (rentalsScrollRef.current) rentalsScrollRef.current.scrollLeft = 0;
  }, [rentalsList]);

  React.useEffect(() => {
    if (staysScrollRef.current) staysScrollRef.current.scrollLeft = 0;
  }, [hotelsList]);

  // Close modal on Escape key and prevent background scroll while open
  React.useEffect(() => {
    if (!selectedRental && !selectedStay) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedRental(null);
        setSelectedStay(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [selectedRental, selectedStay]);

  const rentalsScrollRef = useRef<HTMLDivElement>(null);
  const staysScrollRef = useRef<HTMLDivElement>(null);

  // Dynamic Fuzzy Multi-keyword Matching for Rentals
  const filteredRentals = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const words = q.split(/\s+/).filter(Boolean);

    return rentalsList.filter((rental) => {
      const matchesLocation =
        selectedLocation === "All Locations" || rental.city === selectedLocation;
      if (!matchesLocation) return false;

      if (!q) return true;

      const searchableText = [
        rental.title,
        rental.locality,
        rental.city,
        rental.propertyType,
        rental.furnishing,
        `${rental.bedrooms} bhk`,
        `${rental.bedrooms} bed`,
        `${rental.bathrooms} bath`,
        rental.description,
        ...rental.amenities,
      ].join(" ").toLowerCase();

      // Matches if full query appears or if any individual word matches
      return (
        searchableText.includes(q) ||
        words.some((word) => searchableText.includes(word))
      );
    });
  }, [rentalsList, searchQuery, selectedLocation]);

  // Dynamic Fuzzy Multi-keyword Matching for Vacation Stays
  const filteredStays = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const words = q.split(/\s+/).filter(Boolean);

    return hotelsList.filter((stay) => {
      const matchesLocation =
        selectedLocation === "All Locations" || stay.city === selectedLocation;
      if (!matchesLocation) return false;

      if (!q) return true;

      const searchableText = [
        stay.title,
        stay.location,
        stay.city,
        stay.category,
        stay.tag,
        `${stay.bedrooms} bed`,
        `${stay.guests} guests`,
        stay.description,
        ...stay.amenities,
      ].join(" ").toLowerCase();

      // Matches if full query appears or if any individual word matches
      return (
        searchableText.includes(q) ||
        words.some((word) => searchableText.includes(word))
      );
    });
  }, [hotelsList, searchQuery, selectedLocation]);

  const topRentals = filteredRentals.slice(0, 5);
  const topStays = filteredStays.slice(0, 5);

  const scrollContainer = (ref: React.RefObject<HTMLDivElement | null>, direction: "left" | "right") => {
    if (ref.current) {
      const { scrollLeft, clientWidth } = ref.current;
      const scrollAmount = clientWidth * 0.75;
      ref.current.scrollTo({
        left: direction === "left" ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
        behavior: "smooth",
      });
    }
  };

  // Pre-compiled popular suggestion tags
  const popularSuggestions = [
    { label: "1 BHK", type: "type" },
    { label: "2 BHK", type: "type" },
    { label: "3 BHK", type: "type" },
    { label: "Villa", type: "type" },
    { label: "Fully Furnished", type: "furnishing" },
    { label: "Guwahati", type: "location" },
    { label: "Shillong", type: "location" },
    { label: "Boutique Hotel", type: "stay" },
    { label: "Vacation Home", type: "stay" },
  ];

  // Dynamic Suggestions based on user query or popular options
  const matchingSuggestions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];

    const pool = [
      "1 BHK Studio",
      "2 BHK Builder Floor",
      "3 BHK Apartment",
      "4 BHK Luxury Villa",
      "Duplex Penthouse",
      "Fully Furnished",
      "Semi-Furnished",
      "Boutique Hotel",
      "Vacation Home",
      "Luxury Resort",
      "Architectural Homestay",
      "Guwahati",
      "GS Road, Guwahati",
      "Beltola, Guwahati",
      "Zoo Road, Guwahati",
      "Six Mile, Guwahati",
      "Chandmari, Guwahati",
      "Shillong",
      "Laitumkhrah, Shillong",
      "Upper Shillong",
      "Kaziranga",
      "Jorhat",
      "Tezpur",
      "India",
      "Worldwide Destinations",
    ];

    const words = q.split(/\s+/).filter(Boolean);
    return pool.filter((item) => {
      const itemLower = item.toLowerCase();
      return words.some((w) => itemLower.includes(w)) || itemLower.includes(q);
    }).slice(0, 6);
  }, [searchQuery]);

  return (
    <div className="min-h-screen bg-white pb-20 font-sans">
      
      {/* 1. Stylish Minimal Header & Dynamic World Search Bar (Clean White Theme) */}
      <section className="bg-white border-b border-neutral-100 pt-8 sm:pt-12 lg:pt-16 pb-6 sm:pb-10 px-3.5 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
          
          {/* Header Title */}
          <div className="text-center space-y-2">
            <span className="text-[10px] sm:text-xs font-bold tracking-[0.25em] text-rose-600 uppercase block font-mono">
              DESIGN NAYAN STAY & DISCOVER
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-neutral-950 tracking-tight leading-tight">
              Rental Houses &amp; <span className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 bg-clip-text text-transparent">Hotel Stays</span>
            </h1>
            <p className="text-neutral-500 text-xs sm:text-sm md:text-base max-w-xl mx-auto font-normal">
              Find verified rental homes, furnished apartments, boutique hotels, and vacation villas worldwide.
            </p>
          </div>

          {/* Dynamic World & Type Search Bar */}
          <div className="relative max-w-2xl mx-auto w-full pt-1">
            <div className="flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 sm:py-3.5 bg-neutral-50 hover:bg-white rounded-2xl border border-neutral-200 hover:border-neutral-300 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/10 focus-within:bg-white transition-all shadow-xs">
              <Search className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any location, 1 BHK, fully furnished, or hotel stay..."
                className="w-full bg-transparent text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="w-5 h-5 rounded-full bg-neutral-200 hover:bg-neutral-300 text-neutral-700 flex items-center justify-center text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Smart Suggestions Dropdown / Inline Bar */}
            {searchQuery && matchingSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1.5 p-2 bg-white rounded-xl border border-neutral-200 shadow-xl z-30 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 px-2 py-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-rose-500" />
                  <span>Suggested Matches</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {matchingSuggestions.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSearchQuery(suggestion)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-50 hover:bg-rose-50 text-neutral-700 hover:text-rose-600 border border-neutral-200/80 hover:border-rose-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Search className="w-2.5 h-2.5 text-neutral-400" />
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Filter Suggestion Pills */}
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pt-3 pb-1 -mx-2 px-2">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-400 shrink-0 font-mono">
                Popular:
              </span>
              {popularSuggestions.map((tag) => {
                const isActive = searchQuery.toLowerCase() === tag.label.toLowerCase();
                return (
                  <button
                    key={tag.label}
                    onClick={() => {
                      if (isActive) {
                        setSearchQuery("");
                      } else {
                        setSearchQuery(tag.label);
                        setSelectedLocation("All Locations");
                      }
                    }}
                    className={cn(
                      "shrink-0 px-2.5 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-medium transition-all duration-150 cursor-pointer active:scale-95 border",
                      isActive
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs font-semibold"
                        : "bg-white hover:bg-neutral-50 text-neutral-600 border-neutral-200"
                    )}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

        </div>
      </section>

      {/* 2. Top Section: Rented Houses Near You */}
      <section className="py-10 sm:py-16 px-4 sm:px-6 max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {(rentalsStatus === "error" || hotelsStatus === "error") && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-center sm:text-left">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <p className="text-xs sm:text-sm font-semibold text-neutral-900">
                Unable to load some live property listings right now.
              </p>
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
        )}
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase block mb-1.5 font-mono">
              LOCALITY RENTALS
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-neutral-950 tracking-tight">
              Rented Houses <span className="text-rose-600">Near You</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-1 font-normal">
              Showing {topRentals.length} verified rental houses in your locality
            </p>
          </div>

          <div className="hidden 2xl:flex items-center gap-1.5">
            <button
              onClick={() => scrollContainer(rentalsScrollRef, "left")}
              className="w-9 h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
              aria-label="Previous rental"
            >
              <ChevronLeft className="w-4 h-4 text-rose-600" />
            </button>
            <button
              onClick={() => scrollContainer(rentalsScrollRef, "right")}
              className="w-9 h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
              aria-label="Next rental"
            >
              <ChevronRight className="w-4 h-4 text-rose-600" />
            </button>
          </div>
        </div>

        <div
          ref={rentalsScrollRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar [overflow-anchor:none] overscroll-x-contain -mx-4 px-4 sm:-mx-6 sm:px-6 pb-4"
        >
          {topRentals.map((rental) => (
            <div
              key={rental.id}
              onClick={() => setSelectedRental(rental)}
              className="shrink-0 w-[270px] sm:w-[330px] snap-start rounded-2xl bg-white border border-neutral-200/90 overflow-hidden shadow-lg hover:shadow-2xl transition-[transform,box-shadow,border-color] duration-200 ease-out flex flex-col justify-between group active:scale-[0.99] cursor-pointer transform-gpu crisp-transform"
            >
              <div className="relative aspect-[16/11] overflow-hidden bg-neutral-100">
                <img
                  src={rental.image}
                  alt={rental.title}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-[9px] font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {rental.propertyType}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-neutral-950/80 backdrop-blur-md px-2 py-1 rounded-lg text-white text-[10px] font-bold font-mono">
                  {rental.furnishing}
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-neutral-500 mb-1">
                    <MapPin className="w-3 h-3 text-rose-600 shrink-0" />
                    <span className="truncate">{rental.locality}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-neutral-950 group-hover:text-rose-600 transition-colors line-clamp-1">
                    {rental.title}
                  </h3>
                  
                  <div className="flex items-center gap-2.5 text-[11px] text-neutral-600 pt-2">
                    <div className="flex items-center gap-1">
                      <BedDouble className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{rental.bedrooms} Bed</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                      <Bath className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{rental.bathrooms} Bath</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                      <Maximize2 className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{rental.carpetAreaSqFt} sq.ft</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                  <div>
                    <span className="text-[10px] text-neutral-400 block leading-tight">Monthly Rent</span>
                    <span className="text-sm sm:text-base font-extrabold text-neutral-950 font-mono">
                      ₹{rental.monthlyRent.toLocaleString()}
                      <span className="text-[10px] font-normal text-neutral-500"> /mo</span>
                    </span>
                  </div>

                  <span className="px-3.5 py-2 rounded-xl bg-neutral-950 group-hover:bg-rose-600 text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-all active:scale-95">
                    View House
                  </span>
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/stay/rentals"
            className="shrink-0 w-[200px] sm:w-[260px] snap-start rounded-2xl bg-neutral-950 text-white p-6 flex flex-col items-center justify-center text-center group hover:bg-neutral-900 transition-all duration-300 shadow-xl active:scale-[0.98]"
          >
            <div className="w-12 h-12 rounded-2xl bg-neutral-800 border border-neutral-700 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-rose-600 group-hover:border-rose-500 transition-all">
              <Building2 className="w-5 h-5 text-rose-400 group-hover:text-white transition-colors" />
            </div>
            <span className="text-[10px] font-bold tracking-wider text-rose-500 uppercase font-mono mb-1">
              LOCALITY SEARCH
            </span>
            <h4 className="text-sm sm:text-base font-bold text-white mb-1.5">
              Explore All Rental Houses
            </h4>
            <p className="text-[11px] text-neutral-400 mb-4 font-normal leading-relaxed">
              Find 1, 2, 3 BHK flats, builder floors & villas near you
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-500 group-hover:text-rose-400">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        </div>
      </section>

      {/* 3. Below Section: Vacation Homes & Boutique Hotels */}
      <section className="py-10 sm:py-16 px-4 sm:px-6 max-w-7xl mx-auto space-y-6 sm:space-y-8 border-t border-neutral-100">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase block mb-1.5 font-mono">
              CURATED HOTEL & VACATION STAYS
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-neutral-950 tracking-tight">
              Vacation Homes & <span className="text-rose-600">Boutique Hotels</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-1 font-normal">
              Showing {topStays.length} experiential villas and boutique stays
            </p>
          </div>

          <div className="hidden 2xl:flex items-center gap-1.5">
            <button
              onClick={() => scrollContainer(staysScrollRef, "left")}
              className="w-9 h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
              aria-label="Previous stay"
            >
              <ChevronLeft className="w-4 h-4 text-rose-600" />
            </button>
            <button
              onClick={() => scrollContainer(staysScrollRef, "right")}
              className="w-9 h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
              aria-label="Next stay"
            >
              <ChevronRight className="w-4 h-4 text-rose-600" />
            </button>
          </div>
        </div>

        <div
          ref={staysScrollRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar [overflow-anchor:none] overscroll-x-contain -mx-4 px-4 sm:-mx-6 sm:px-6 pb-4"
        >
          {topStays.map((stay) => (
            <div
              key={stay.id}
              onClick={() => setSelectedStay(stay)}
              className="shrink-0 w-[270px] sm:w-[330px] snap-start rounded-2xl bg-white border border-neutral-200/90 overflow-hidden shadow-lg hover:shadow-2xl transition-[transform,box-shadow,border-color] duration-200 ease-out flex flex-col justify-between group active:scale-[0.99] cursor-pointer transform-gpu crisp-transform"
            >
              <div className="relative aspect-[16/11] overflow-hidden bg-neutral-100">
                <img
                  src={stay.image}
                  alt={stay.title}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-0.5 rounded-md bg-neutral-950/80 backdrop-blur-md text-[9px] font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {stay.tag}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-md px-2 py-1 rounded-lg flex items-center gap-1 shadow-sm">
                  <Star className="w-3 h-3 fill-rose-600 text-rose-600" />
                  <span className="text-[11px] font-bold text-neutral-900 font-mono">{stay.rating}</span>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-neutral-500 mb-1">
                    <MapPin className="w-3 h-3 text-rose-600 shrink-0" />
                    <span className="truncate">{stay.location}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-neutral-950 group-hover:text-rose-600 transition-colors line-clamp-1">
                    {stay.title}
                  </h3>
                  <p className="text-[11px] text-neutral-500 line-clamp-2 mt-1 font-normal leading-relaxed">
                    {stay.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                  <div>
                    <span className="text-[10px] text-neutral-400 block leading-tight">Starting from</span>
                    <span className="text-sm sm:text-base font-extrabold text-neutral-950 font-mono">
                      ₹{stay.pricePerNight.toLocaleString()}
                      <span className="text-[10px] font-normal text-neutral-500"> /night</span>
                    </span>
                  </div>

                  <span className="px-3.5 py-2 rounded-xl bg-neutral-950 group-hover:bg-rose-600 text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-all active:scale-95">
                    View Details
                  </span>
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/stay/hotels"
            className="shrink-0 w-[200px] sm:w-[260px] snap-start rounded-2xl bg-neutral-950 text-white p-6 flex flex-col items-center justify-center text-center group hover:bg-neutral-900 transition-all duration-300 shadow-xl active:scale-[0.98]"
          >
            <div className="w-12 h-12 rounded-2xl bg-neutral-800 border border-neutral-700 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-rose-600 group-hover:border-rose-500 transition-all">
              <Hotel className="w-5 h-5 text-rose-400 group-hover:text-white transition-colors" />
            </div>
            <span className="text-[10px] font-bold tracking-wider text-rose-500 uppercase font-mono mb-1">
              DISCOVER MORE
            </span>
            <h4 className="text-sm sm:text-base font-bold text-white mb-1.5">
              Explore All Stays & Hotels
            </h4>
            <p className="text-[11px] text-neutral-400 mb-4 font-normal leading-relaxed">
              Browse full catalog with instant booking & amenities
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-500 group-hover:text-rose-400">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        </div>
      </section>

      {/* 4. Host with Us */}
      <section className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="p-8 sm:p-12 rounded-3xl bg-neutral-50 border border-neutral-200/80 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase font-mono block">
              PROPERTY MANAGEMENT & LISTING
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-neutral-950">
              Own a Rental Flat, Luxury Villa, or Boutique Hotel?
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-xl">
              Partner with Design Nayan Stay to manage, redesign, and list your residential or hospitality property for high-yield bookings.
            </p>
          </div>
          <Link
            href="/contact"
            className="px-6 py-3.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-2 whitespace-nowrap"
          >
            <span>LIST YOUR PROPERTY</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 5. Rented House Detail Modal Card */}
      {selectedRental && (
        <div 
          onClick={() => setSelectedRental(null)}
          data-lenis-prevent="true"
          className="fixed inset-0 z-[200] bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent="true"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full h-[88vh] max-h-[88vh] flex flex-col shadow-2xl border border-neutral-200 text-neutral-900 relative my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-neutral-100 bg-[#fafafa] shrink-0">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                <span className="text-xs font-mono uppercase tracking-widest text-neutral-600 font-bold">
                  Design Nayan Stay • Property Details
                </span>
              </div>

              <button
                onClick={() => setSelectedRental(null)}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-95 text-neutral-700 hover:text-neutral-950 flex items-center justify-center transition-all cursor-pointer border border-neutral-200 shadow-2xs"
                aria-label="Close"
                title="Close (Esc)"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <div
              data-lenis-prevent="true"
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="overflow-y-auto overscroll-contain flex-1 min-h-0 p-4 sm:p-6 space-y-4"
            >
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-neutral-900 rounded-xl sm:rounded-2xl overflow-hidden group">
                <button
                  type="button"
                  onClick={() =>
                    setViewerImage({
                      src: selectedRental.image,
                      alt: selectedRental.title,
                      caption: `${selectedRental.title} • ${selectedRental.locality}`,
                    })
                  }
                  aria-label={`View ${selectedRental.title} full screen`}
                  className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                >
                  <img
                    src={selectedRental.image}
                    alt={selectedRental.title}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-none">
                  <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-md bg-rose-600 text-[9px] sm:text-xs font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {selectedRental.propertyType}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setViewerImage({
                      src: selectedRental.image,
                      alt: selectedRental.title,
                      caption: `${selectedRental.title} • ${selectedRental.locality}`,
                    })
                  }
                  aria-label={`Expand ${selectedRental.title} photo`}
                  title="View full screen"
                  className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 w-8 h-8 rounded-full bg-neutral-950/75 hover:bg-neutral-950 text-white backdrop-blur-md flex items-center justify-center border border-white/20 shadow-md cursor-pointer transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <div className="absolute bottom-2 left-2 right-2 sm:bottom-4 sm:left-4 sm:right-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 sm:p-4 rounded-xl text-white pointer-events-none">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-[10px] sm:text-xs text-white font-medium mb-1.5 shadow-2xs">
                    <MapPin className="w-3 h-3 text-white shrink-0" />
                    <span>{selectedRental.locality}</span>
                  </div>
                  <h2 className="text-base sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                    {selectedRental.title}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-neutral-50 p-2.5 sm:p-3.5 rounded-xl border border-neutral-200/80 text-center">
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Size / Area</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 font-mono mt-0.5">{selectedRental.carpetAreaSqFt} sq.ft</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Rooms</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5">{selectedRental.bedrooms} Bed • {selectedRental.bathrooms} Bath</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Furnishing</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5 truncate">{selectedRental.furnishing}</div>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  House Details
                </h3>
                <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed font-normal">
                  {selectedRental.description}
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  Included Amenities
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {selectedRental.amenities.map((amenity, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px] sm:text-xs text-neutral-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{amenity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 sm:p-4 border-t border-neutral-200/80 bg-neutral-50 flex flex-row items-center gap-2 sm:gap-3 shrink-0">
              <a
                href={formatWhatsAppUrl(
                  whatsappRaw,
                  `Hi Design Nayan Stay! I am interested in visiting *${selectedRental.title}* in ${selectedRental.locality} (Rent: ₹${selectedRental.monthlyRent.toLocaleString()}/mo). Please share available visiting slots.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp Us</span>
              </a>

              <Link
                href={`/contact?service=Property+Rental&property=${encodeURIComponent(selectedRental.title)}`}
                onClick={() => setSelectedRental(null)}
                className="flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl bg-neutral-950 hover:bg-rose-600 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
              >
                <span>Contact Us</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 6. Hotel & Vacation Stay Detail Modal Card */}
      {selectedStay && (
        <div 
          onClick={() => setSelectedStay(null)}
          data-lenis-prevent="true"
          className="fixed inset-0 z-[200] bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent="true"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full h-[88vh] max-h-[88vh] flex flex-col shadow-2xl border border-neutral-200 text-neutral-900 relative my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-neutral-100 bg-[#fafafa] shrink-0">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                <span className="text-xs font-mono uppercase tracking-widest text-neutral-600 font-bold">
                  Design Nayan Stay • Hotel Details
                </span>
              </div>

              <button
                onClick={() => setSelectedStay(null)}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-95 text-neutral-700 hover:text-neutral-950 flex items-center justify-center transition-all cursor-pointer border border-neutral-200 shadow-2xs"
                aria-label="Close"
                title="Close (Esc)"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <div
              data-lenis-prevent="true"
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="overflow-y-auto overscroll-contain flex-1 min-h-0 p-4 sm:p-6 space-y-4"
            >
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-neutral-900 rounded-xl sm:rounded-2xl overflow-hidden group">
                <button
                  type="button"
                  onClick={() =>
                    setViewerImage({
                      src: selectedStay.image,
                      alt: selectedStay.title,
                      caption: `${selectedStay.title} • ${selectedStay.location}`,
                    })
                  }
                  aria-label={`View ${selectedStay.title} full screen`}
                  className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                >
                  <img
                    src={selectedStay.image}
                    alt={selectedStay.title}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-none">
                  <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-md bg-neutral-950/80 backdrop-blur-md text-[9px] sm:text-xs font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {selectedStay.category}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setViewerImage({
                      src: selectedStay.image,
                      alt: selectedStay.title,
                      caption: `${selectedStay.title} • ${selectedStay.location}`,
                    })
                  }
                  aria-label={`Expand ${selectedStay.title} photo`}
                  title="View full screen"
                  className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 w-8 h-8 rounded-full bg-neutral-950/75 hover:bg-neutral-950 text-white backdrop-blur-md flex items-center justify-center border border-white/20 shadow-md cursor-pointer transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <div className="absolute bottom-2 left-2 right-2 sm:bottom-4 sm:left-4 sm:right-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 sm:p-4 rounded-xl text-white pointer-events-none">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-[10px] sm:text-xs text-white font-medium mb-1.5 shadow-2xs">
                    <MapPin className="w-3 h-3 text-white shrink-0" />
                    <span>{selectedStay.location}</span>
                  </div>
                  <h2 className="text-base sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                    {selectedStay.title}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-neutral-50 p-2.5 sm:p-3.5 rounded-xl border border-neutral-200/80 text-center">
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Starting Rate</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 font-mono mt-0.5">₹{selectedStay.pricePerNight.toLocaleString()}/night</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Capacity</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5">{selectedStay.guests} Guests • {selectedStay.bedrooms} Beds</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Rating</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5 flex items-center justify-center gap-1">
                    <Star className="w-3 h-3 fill-rose-600 text-rose-600" />
                    <span>{selectedStay.rating} ({selectedStay.reviewsCount})</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  Stay & Experience Details
                </h3>
                <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed font-normal">
                  {selectedStay.description}
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  Included Amenities
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {selectedStay.amenities.map((amenity, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px] sm:text-xs text-neutral-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{amenity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 sm:p-4 border-t border-neutral-200/80 bg-neutral-50 flex flex-row items-center gap-2 sm:gap-3 shrink-0">
              <a
                href={formatWhatsAppUrl(
                  whatsappRaw,
                  `Hi Design Nayan Stay! I am interested in booking *${selectedStay.title}* in ${selectedStay.city} (Starting ₹${selectedStay.pricePerNight.toLocaleString()}/night). Please share availability.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp Us</span>
              </a>

              <Link
                href={`/contact?service=Hotel+Stay&property=${encodeURIComponent(selectedStay.title)}`}
                onClick={() => setSelectedStay(null)}
                className="flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl bg-neutral-950 hover:bg-rose-600 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
              >
                <span>Contact Us</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <FullScreenImageViewer
        isOpen={Boolean(viewerImage)}
        onClose={() => setViewerImage(null)}
        src={viewerImage?.src}
        alt={viewerImage?.alt}
        caption={viewerImage?.caption}
      />

    </div>
  );
}
