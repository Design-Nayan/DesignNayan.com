"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Star, ChevronLeft, ChevronRight, MessageSquareQuote, ArrowRight, AlertCircle, RefreshCw } from "lucide-react";
import { TestimonialItem } from "../types/testimonials.types";
import { getTestimonialsFromDB, clearClientMemoryCache } from "@/lib/db-service";
import { cn } from "@/lib/utils";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface TestimonialsSectionProps {
  initialTestimonials?: ServerHydratedList<TestimonialItem>;
}

export function TestimonialsSection({ initialTestimonials }: TestimonialsSectionProps = {}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [testimonialsList, setTestimonialsList] = useState<TestimonialItem[]>(() =>
    initialTestimonials?.status === "ready" ? initialTestimonials.items : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    initialTestimonials ? initialTestimonials.status : "loading"
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const statusRef = useRef<CatalogLoadStatus>(status);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!initialTestimonials) return;
    if (initialTestimonials.status === "ready") {
      setTestimonialsList(initialTestimonials.items);
      setStatus("ready");
    } else if (statusRef.current !== "ready") {
      setStatus("error");
    }
  }, [initialTestimonials]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setStatus("loading");
    }
    getTestimonialsFromDB()
      .then((dbList) => {
        if (reqId !== requestIdRef.current) return;
        if (dbList !== null) {
          setTestimonialsList(dbList);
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
    if (!initialTestimonials) {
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
  }, [initialTestimonials, fetchLatest]);

  // Ensure carousel always starts at the first card on load or updates
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
      setActiveIndex(0);
    }
  }, [testimonialsList]);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const index = Math.round(scrollLeft / (clientWidth * 0.75));
      setActiveIndex(Math.min(index, testimonialsList.length));
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollAmount = clientWidth * 0.75;
      scrollRef.current.scrollTo({
        left: direction === "left" ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const displayedTestimonials = testimonialsList.slice(0, 5);

  return (
    <section className="py-14 sm:py-20 lg:py-24 px-4 sm:px-6 bg-neutral-50/50">
      <div className="max-w-7xl mx-auto">
        
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8 sm:mb-12 lg:mb-16 gap-4">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase block mb-1.5 sm:mb-2 font-mono">
              TESTIMONIALS
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-neutral-950 tracking-tight">
              What Our <span className="text-rose-600">Clients Say</span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Navigation Arrows: available on tablet & desktop */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => scroll("left")}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
                aria-label="Previous testimonial"
              >
                <ChevronLeft className="w-4 h-4 text-rose-600" />
              </button>
              <button
                onClick={() => scroll("right")}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-neutral-200 hover:border-neutral-900 bg-white flex items-center justify-center text-neutral-700 hover:text-neutral-950 transition-colors active:scale-95 shadow-sm cursor-pointer"
                aria-label="Next testimonial"
              >
                <ChevronRight className="w-4 h-4 text-rose-600" />
              </button>
            </div>

            {/* Desktop View All Link */}
            <Link
              href="/testimonials"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 hover:text-rose-700 transition-colors"
            >
              <span>View All Reviews</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Testimonials Carousel */}
        {status === "loading" ? (
          <div className="flex gap-4 sm:gap-6 overflow-hidden pb-3 sm:pb-4">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="shrink-0 w-[260px] sm:w-[320px] md:w-[350px] lg:w-[380px] rounded-xl sm:rounded-2xl bg-white border border-neutral-200/80 p-5 sm:p-7 space-y-4 animate-pulse"
              >
                <div className="h-4 w-24 bg-neutral-200/80 rounded" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-neutral-200/60 rounded" />
                  <div className="h-3 w-5/6 bg-neutral-200/60 rounded" />
                </div>
                <div className="flex items-center gap-3 pt-3 border-t border-neutral-100">
                  <div className="w-9 h-9 rounded-full bg-neutral-200/80" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3 w-28 bg-neutral-200/80 rounded" />
                    <div className="h-2.5 w-20 bg-neutral-200/60 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-rose-600 mx-auto" />
            <p className="text-sm font-semibold text-neutral-900">Unable to load client testimonials right now.</p>
            <button
              type="button"
              onClick={() => fetchLatest({ background: false, forceRefresh: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : displayedTestimonials.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-neutral-900">No client testimonials published yet.</p>
            <p className="text-xs text-neutral-500">Verified client reviews will appear here once published.</p>
          </div>
        ) : (
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar [overflow-anchor:none] overscroll-x-contain -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 pb-3 sm:pb-4"
        >
          {displayedTestimonials.map((testimonial) => (
            <div
              key={testimonial.id}
              className="shrink-0 w-[260px] sm:w-[320px] md:w-[350px] lg:w-[380px] snap-start rounded-xl sm:rounded-2xl bg-white border border-neutral-200/90 p-4 sm:p-6 lg:p-7 shadow-sm hover:shadow-xl hover:border-neutral-300 transition-all duration-300 flex flex-col justify-between"
            >
              {/* Star Rating */}
              <div className="flex items-center gap-1 text-rose-600 mb-3 sm:mb-4">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-rose-600" />
                ))}
              </div>

              {/* Quote */}
              <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed font-normal mb-5 sm:mb-6 flex-1 line-clamp-4">
                &ldquo;{testimonial.quote}&rdquo;
              </p>

              {/* Author */}
              <div className="flex items-center gap-2.5 sm:gap-3 border-t border-neutral-100 pt-3 sm:pt-4">
                <img
                  src={testimonial.avatar}
                  alt={testimonial.name}
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover shrink-0 border border-neutral-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold text-neutral-900 truncate">
                    {testimonial.name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-neutral-500 truncate font-normal">
                    {testimonial.role}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* End-of-Scroll "View More" Card: Routes to /testimonials */}
          <Link
            href="/testimonials"
            className="shrink-0 w-[200px] sm:w-[260px] snap-start rounded-xl sm:rounded-2xl bg-neutral-950 text-white p-5 sm:p-6 flex flex-col items-center justify-center text-center group hover:bg-neutral-900 transition-all duration-300 shadow-md active:scale-[0.98]"
          >
            <div className="w-10 h-10 rounded-xl bg-neutral-800 border border-neutral-700 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:bg-rose-600 group-hover:border-rose-500 transition-all">
              <MessageSquareQuote className="w-4 h-4 text-rose-400 group-hover:text-white transition-colors" />
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-white mb-1">
              All Reviews
            </h4>
            <p className="text-[10px] text-neutral-400 mb-3">
              Read all verified client feedback
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-500 group-hover:text-rose-400">
              <span>View More</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        </div>
        )}

        {/* Mobile Swipe Indicator Dots */}
        {status === "ready" && displayedTestimonials.length > 0 && (
        <div className="flex md:hidden items-center justify-center gap-1.5 pt-3 sm:pt-4">
          {[...displayedTestimonials, { id: "view-more" }].map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                if (scrollRef.current) {
                  const cardWidth = scrollRef.current.clientWidth * 0.75;
                  scrollRef.current.scrollTo({ left: idx * cardWidth, behavior: "smooth" });
                }
              }}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                activeIndex === idx ? "w-6 bg-rose-600" : "w-1.5 bg-neutral-300"
              )}
              aria-label={`Go to testimonial ${idx + 1}`}
            />
          ))}
        </div>
        )}

      </div>
    </section>
  );
}
