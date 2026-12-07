"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { 
  Search, 
  MapPin, 
  Star, 
  ArrowLeft, 
  ArrowRight, 
  Users, 
  BedDouble, 
  Bath, 
  CheckCircle2, 
  Hotel, 
  MessageSquare, 
  Maximize2,
  X,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { stayLocations, StayProperty } from "../data/stay.data";
import { cn } from "@/lib/utils";
import { getStayHotelsFromDB, clearClientMemoryCache } from "@/lib/db-service";
import { formatWhatsAppUrl, subscribeToContactWhatsapp } from "@/lib/whatsapp";
import { siteConfig } from "@/config/site";
import { FullScreenImageViewer } from "@/components/common/FullScreenImageViewer";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface HotelsCatalogViewProps {
  initialHotels?: ServerHydratedList<StayProperty>;
}

export function HotelsCatalogView({ initialHotels }: HotelsCatalogViewProps = {}) {
  const searchParams = useSearchParams();
  const initialPropertyId = searchParams.get("property");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [whatsappRaw, setWhatsappRaw] = useState<string>(siteConfig.contact.whatsapp);

  React.useEffect(() => {
    return subscribeToContactWhatsapp(setWhatsappRaw);
  }, []);
  const [selectedProperty, setSelectedProperty] = useState<StayProperty | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [isHotelsLoaded, setIsHotelsLoaded] = useState(false);
  const dismissedPropertyParamRef = React.useRef<string | null>(null);

  // Close on Escape key and prevent background scroll while open
  React.useEffect(() => {
    if (!selectedProperty) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (initialPropertyId) {
          dismissedPropertyParamRef.current = initialPropertyId;
        }
        setSelectedProperty(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [selectedProperty, initialPropertyId]);

  const [hotelsList, setHotelsList] = useState<StayProperty[]>(() =>
    initialHotels?.status === "ready" ? initialHotels.items : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    initialHotels ? initialHotels.status : "loading"
  );
  const statusRef = useRef<CatalogLoadStatus>(status);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    statusRef.current = status;
    if (status !== "loading") setIsHotelsLoaded(true);
  }, [status]);

  useEffect(() => {
    if (!initialHotels) return;
    if (initialHotels.status === "ready") {
      setHotelsList(initialHotels.items);
      setStatus("ready");
      setIsHotelsLoaded(true);
    } else if (statusRef.current !== "ready") {
      setStatus("error");
      setIsHotelsLoaded(true);
    }
  }, [initialHotels]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setStatus("loading");
    }
    getStayHotelsFromDB()
      .then((dbHotels) => {
        if (reqId !== requestIdRef.current) return;
        if (dbHotels !== null) {
          setHotelsList(dbHotels);
          setStatus("ready");
        } else if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
        setIsHotelsLoaded(true);
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return;
        if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
        setIsHotelsLoaded(true);
      });
  }, []);

  React.useEffect(() => {
    if (!initialHotels) {
      fetchLatest({ background: false });
    } else {
      setIsHotelsLoaded(true);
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
  }, [initialHotels, fetchLatest]);

  React.useEffect(() => {
    if (dismissedPropertyParamRef.current && dismissedPropertyParamRef.current !== initialPropertyId) {
      dismissedPropertyParamRef.current = null;
    }

    if (!isHotelsLoaded) return;

    if (!initialPropertyId) {
      return;
    }

    if (dismissedPropertyParamRef.current === initialPropertyId) {
      return;
    }

    const matchedHotel =
      hotelsList.find((p) => p.id === initialPropertyId || p.slug === initialPropertyId) || null;
    setSelectedProperty(matchedHotel);
  }, [initialPropertyId, hotelsList, isHotelsLoaded]);

  const categories = ["ALL", "Vacation Home", "Boutique Hotel", "Luxury Resort", "Architectural Homestay"];

  const filteredProperties = hotelsList.filter((property) => {
    const matchesSearch =
      property.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      property.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      property.city.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesLocation =
      selectedLocation === "All Locations" || property.city === selectedLocation;

    const matchesCategory =
      selectedCategory === "ALL" || property.category === selectedCategory;

    return matchesSearch && matchesLocation && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-neutral-50/60 select-none pb-20 font-sans">
      
      {/* 1. Header Banner & Search Deck */}
      <section className="bg-neutral-950 text-white pt-10 pb-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Link
            href="/stay"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-500 hover:text-rose-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Stay & Discover</span>
          </Link>

          <div className="max-w-3xl space-y-2">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-500 uppercase block font-mono">
              HOTEL & VACATION HOME BOOKING
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
              Hotels & <span className="text-rose-500">Vacation Homes</span>
            </h1>
            <p className="text-neutral-400 text-xs sm:text-sm md:text-base leading-relaxed">
              Explore authentic luxury villas, colonial tea retreats, and boutique nature hotels across Northeast India.
            </p>
          </div>

          {/* Search Deck */}
          <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-xl border border-neutral-100 text-neutral-900 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-6 flex items-center gap-2.5 px-3 py-2 bg-neutral-50 rounded-xl border border-neutral-200">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by villa name, city, or destination..."
                className="w-full bg-transparent text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-neutral-400 hover:text-neutral-700 font-bold px-1"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Location Filter Dropdown */}
            <div className="md:col-span-3 flex items-center gap-2 px-3 py-2 bg-neutral-50 rounded-xl border border-neutral-200">
              <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full bg-transparent text-xs sm:text-sm font-semibold text-neutral-800 focus:outline-none cursor-pointer"
              >
                {stayLocations.map((loc) => (
                  <option key={loc} value={loc} className="text-neutral-900">
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset / Count Action */}
            <div className="md:col-span-3 flex items-center justify-between px-1">
              <span className="text-xs font-bold text-neutral-600 font-mono">
                {filteredProperties.length} Properties
              </span>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedLocation("All Locations");
                  setSelectedCategory("ALL");
                }}
                className="text-xs font-bold text-rose-600 hover:underline uppercase"
              >
                Reset Filters
              </button>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "shrink-0 px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer active:scale-95",
                    isSelected
                      ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                      : "bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800"
                  )}
                >
                  {cat === "ALL" ? "All Properties" : cat}
                </button>
              );
            })}
          </div>

        </div>
      </section>

      {/* 2. Properties Catalog Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6">
        {status === "loading" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="rounded-3xl bg-white border border-neutral-200/90 overflow-hidden shadow-lg animate-pulse">
                <div className="aspect-[16/11] bg-neutral-200/70" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-2/3 bg-neutral-200/80 rounded" />
                  <div className="h-3 w-full bg-neutral-200/60 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <div className="text-center py-16 sm:py-20 px-4 bg-white rounded-3xl border border-neutral-200/90 shadow-lg space-y-4">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <h3 className="text-base sm:text-lg font-bold text-neutral-950">Unable to load stay properties right now</h3>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={() => fetchLatest({ background: false, forceRefresh: true })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : isHotelsLoaded && filteredProperties.length === 0 ? (
          <div className="text-center py-16 sm:py-20 px-4 bg-white rounded-3xl border border-neutral-200/90 shadow-lg space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-500 flex items-center justify-center mx-auto">
              <Search className="w-5 h-5" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-neutral-950">
              {hotelsList.length === 0
                ? "No stay properties are currently listed"
                : "No matching stay properties found"}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
              {hotelsList.length === 0
                ? "New curated hotels, homestays, and vacation properties will appear here once published."
                : "Try adjusting your search keywords, location, or property category filters."}
            </p>
            {(searchQuery ||
              selectedLocation !== "All Locations" ||
              selectedCategory !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedLocation("All Locations");
                  setSelectedCategory("ALL");
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredProperties.map((stay) => (
            <div
              key={stay.id}
              onClick={() => setSelectedProperty(stay)}
              className="rounded-3xl bg-white border border-neutral-200/90 overflow-hidden shadow-lg hover:shadow-2xl transition-[box-shadow,border-color,transform] duration-200 ease-out flex flex-col justify-between group active:scale-[0.99] cursor-pointer"
            >
              <div className="relative aspect-[16/11] overflow-hidden bg-neutral-100">
                <img
                  src={stay.image}
                  alt={stay.title}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute top-3.5 left-3.5">
                  <span className="px-2.5 py-1 rounded-md bg-neutral-950/80 backdrop-blur-md text-[10px] font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {stay.tag}
                  </span>
                </div>
                <div className="absolute bottom-3.5 right-3.5 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-sm">
                  <Star className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
                  <span className="text-xs font-bold text-neutral-900 font-mono">{stay.rating}</span>
                  <span className="text-[10px] text-neutral-500 font-normal">({stay.reviewsCount})</span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-neutral-500 mb-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>{stay.location}</span>
                  </div>
                  <h3 className="text-base sm:lg font-bold text-neutral-950 group-hover:text-rose-600 transition-colors">
                    {stay.title}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-1.5 font-normal leading-relaxed line-clamp-2">
                    {stay.description}
                  </p>

                  <div className="flex items-center gap-3 pt-3 text-[11px] text-neutral-600 border-t border-neutral-100 mt-3">
                    <div className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{stay.guests} Guests</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <BedDouble className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{stay.bedrooms} Beds</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Bath className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{stay.bathrooms} Baths</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-3">
                    {stay.amenities.slice(0, 3).map((amenity) => (
                      <span
                        key={amenity}
                        className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-medium text-neutral-700"
                      >
                        {amenity}
                      </span>
                    ))}
                    {stay.amenities.length > 3 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-neutral-50 text-[10px] font-medium text-neutral-400">
                        +{stay.amenities.length - 3} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-neutral-100">
                  <div>
                    <span className="text-[10px] text-neutral-400 block leading-tight">Price per night</span>
                    <span className="text-base sm:text-lg font-extrabold text-neutral-950 font-mono">
                      ₹{stay.pricePerNight.toLocaleString()}
                      <span className="text-xs font-normal text-neutral-500"> /night</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProperty(stay);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-neutral-950 group-hover:bg-rose-600 text-white text-xs font-bold uppercase tracking-wider transition-all active:scale-95 shadow-sm"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </div>
          ))}
          </div>
        )}
      </section>

      {/* 3. Hotel Details Modal */}
      {selectedProperty && (
        <div 
          onClick={() => {
            if (initialPropertyId) {
              dismissedPropertyParamRef.current = initialPropertyId;
            }
            setSelectedProperty(null);
          }}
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
                onClick={() => {
                  if (initialPropertyId) {
                    dismissedPropertyParamRef.current = initialPropertyId;
                  }
                  setSelectedProperty(null);
                }}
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
                  onClick={() => setViewerOpen(true)}
                  aria-label={`View ${selectedProperty.title} full screen`}
                  className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                >
                  <img
                    src={selectedProperty.image}
                    alt={selectedProperty.title}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-none">
                  <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-md bg-neutral-950/80 backdrop-blur-md text-[9px] sm:text-xs font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {selectedProperty.category}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setViewerOpen(true)}
                  aria-label={`Expand ${selectedProperty.title} photo`}
                  title="View full screen"
                  className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 w-8 h-8 rounded-full bg-neutral-950/75 hover:bg-neutral-950 text-white backdrop-blur-md flex items-center justify-center border border-white/20 shadow-md cursor-pointer transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <div className="absolute bottom-2 left-2 right-2 sm:bottom-4 sm:left-4 sm:right-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 sm:p-4 rounded-xl text-white pointer-events-none">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-[10px] sm:text-xs text-white font-medium mb-1.5 shadow-2xs">
                    <MapPin className="w-3 h-3 text-white shrink-0" />
                    <span>{selectedProperty.location}</span>
                  </div>
                  <h2 className="text-base sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                    {selectedProperty.title}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-neutral-50 p-2.5 sm:p-3.5 rounded-xl border border-neutral-200/80 text-center">
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Starting Rate</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 font-mono mt-0.5">₹{selectedProperty.pricePerNight.toLocaleString()}/night</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Capacity</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5">{selectedProperty.guests} Guests • {selectedProperty.bedrooms} Beds</div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Rating</div>
                  <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5 flex items-center justify-center gap-1">
                    <Star className="w-3 h-3 fill-rose-600 text-rose-600" />
                    <span>{selectedProperty.rating} ({selectedProperty.reviewsCount})</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  Stay & Experience Details
                </h3>
                <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed font-normal">
                  {selectedProperty.description}
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
                  Included Amenities
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {selectedProperty.amenities.map((amenity, idx) => (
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
                  `Hi Design Nayan Stay! I am interested in booking *${selectedProperty.title}* in ${selectedProperty.city} (Starting ₹${selectedProperty.pricePerNight.toLocaleString()}/night). Please share availability.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp Us</span>
              </a>

              <Link
                href={`/contact?service=Hotel+Stay&property=${encodeURIComponent(selectedProperty.title)}`}
                onClick={() => setSelectedProperty(null)}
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
        isOpen={viewerOpen && Boolean(selectedProperty)}
        onClose={() => setViewerOpen(false)}
        src={selectedProperty?.image}
        alt={selectedProperty?.title || "Hotel preview"}
        caption={selectedProperty ? `${selectedProperty.title} • ${selectedProperty.location}` : undefined}
      />

    </div>
  );
}
