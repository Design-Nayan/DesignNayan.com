"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Star, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { TestimonialItem } from "../types/testimonials.types";
import { getTestimonialsFromDB, clearClientMemoryCache } from "@/lib/db-service";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface TestimonialsCatalogViewProps {
  initialTestimonials?: ServerHydratedList<TestimonialItem>;
}

export function TestimonialsCatalogView({ initialTestimonials }: TestimonialsCatalogViewProps = {}) {
  const [testimonialsList, setTestimonialsList] = useState<TestimonialItem[]>(() =>
    initialTestimonials?.status === "ready" ? initialTestimonials.items : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    initialTestimonials ? initialTestimonials.status : "loading"
  );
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

  return (
    <div className="min-h-screen bg-neutral-50/60 select-none pb-20 font-sans">
      
      {/* 1. Header Banner */}
      <section className="bg-neutral-950 text-white pt-12 pb-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-500 hover:text-rose-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="max-w-3xl space-y-3">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-500 uppercase block font-mono">
              CLIENT TESTIMONIALS & REVIEWS
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
              What Our Clients <span className="text-rose-500">Say About Us</span>
            </h1>
            <p className="text-neutral-400 text-xs sm:text-base leading-relaxed">
              Read verified feedback from homeowners, hotel partners, commercial developers, and brand founders across Assam and Northeast India.
            </p>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-4 max-w-2xl">
            <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-3xl font-extrabold text-white font-mono">4.9 / 5.0</div>
              <div className="text-[10px] sm:text-xs text-neutral-400 mt-0.5">Average Rating</div>
            </div>
            <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-3xl font-extrabold text-rose-500 font-mono">250+</div>
              <div className="text-[10px] sm:text-xs text-neutral-400 mt-0.5">Projects Delivered</div>
            </div>
            <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-3xl font-extrabold text-emerald-400 font-mono">98%</div>
              <div className="text-[10px] sm:text-xs text-neutral-400 mt-0.5">Client Satisfaction</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Reviews Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6">
        {status === "loading" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="rounded-3xl bg-white border border-neutral-200/90 p-6 sm:p-8 shadow-lg space-y-4 animate-pulse">
                <div className="h-4 w-28 bg-neutral-200/80 rounded" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-neutral-200/60 rounded" />
                  <div className="h-3 w-4/5 bg-neutral-200/60 rounded" />
                </div>
                <div className="flex items-center gap-3 pt-4 border-t border-neutral-100">
                  <div className="w-11 h-11 rounded-full bg-neutral-200/80" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-32 bg-neutral-200/80 rounded" />
                    <div className="h-3 w-24 bg-neutral-200/60 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <div className="rounded-3xl bg-white border border-neutral-200/90 p-12 text-center shadow-lg space-y-4">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
            <h3 className="text-base sm:text-lg font-bold text-neutral-950">Unable to load client testimonials right now</h3>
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
        ) : testimonialsList.length === 0 ? (
          <div className="rounded-3xl bg-white border border-neutral-200/90 p-12 text-center shadow-lg space-y-2">
            <h3 className="text-base sm:text-lg font-bold text-neutral-950">No client testimonials published yet</h3>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">Verified client reviews will appear here once published.</p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {testimonialsList.map((testimonial) => (
            <div
              key={testimonial.id}
              className="rounded-3xl bg-white border border-neutral-200/90 p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1 text-rose-600">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-rose-600" />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md font-mono">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified Project</span>
                  </span>
                </div>

                <p className="text-neutral-700 text-xs sm:text-sm leading-relaxed font-normal mb-6">
                  &ldquo;{testimonial.quote}&rdquo;
                </p>
              </div>

              <div className="flex items-center gap-3 border-t border-neutral-100 pt-4">
                <img
                  src={testimonial.avatar}
                  alt={testimonial.name}
                  className="w-11 h-11 rounded-full object-cover shrink-0 border border-neutral-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-neutral-900 truncate">
                    {testimonial.name}
                  </div>
                  <div className="text-xs text-neutral-500 truncate font-normal">
                    {testimonial.role}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        )}
      </section>

      {/* 3. CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16">
        <div className="p-8 sm:p-12 rounded-3xl bg-neutral-950 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-500 uppercase font-mono block">
              READY TO BUILD WITH US?
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white">
              Start Your Design & Construction Journey Today
            </h3>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-xl">
              Get an initial free consultation and architectural quotation for your residential, commercial, or branding project.
            </p>
          </div>
          <Link
            href="/contact"
            className="px-6 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-2 whitespace-nowrap"
          >
            <span>START A PROJECT</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

    </div>
  );
}
