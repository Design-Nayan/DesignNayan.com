"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { PartnerBrand } from "../types/brands.types";
import { getPartnerBrandsFromDB, clearClientMemoryCache } from "@/lib/db-service";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface BrandLogosMarqueeProps {
  initialBrands?: ServerHydratedList<PartnerBrand>;
}

export function BrandLogosMarquee({ initialBrands }: BrandLogosMarqueeProps = {}) {
  const [brandsList, setBrandsList] = useState<PartnerBrand[]>(() =>
    initialBrands?.status === "ready" ? initialBrands.items : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    initialBrands ? initialBrands.status : "loading"
  );
  const statusRef = useRef<CatalogLoadStatus>(status);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!initialBrands) return;
    if (initialBrands.status === "ready") {
      setBrandsList(initialBrands.items);
      setStatus("ready");
    } else if (statusRef.current !== "ready") {
      setStatus("error");
    }
  }, [initialBrands]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setStatus("loading");
    }
    getPartnerBrandsFromDB()
      .then((dbBrands) => {
        if (reqId !== requestIdRef.current) return;
        if (dbBrands !== null) {
          setBrandsList(dbBrands);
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
    if (!initialBrands) {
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
  }, [initialBrands, fetchLatest]);

  if (status === "ready" && brandsList.length === 0) {
    return null;
  }

  const marqueeItems = [...brandsList, ...brandsList, ...brandsList];

  return (
    <section className="py-8 sm:py-10 bg-white border-y border-neutral-100 overflow-hidden select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-4 text-center">
        <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.25em] text-neutral-400 uppercase font-mono">
          TRUSTED BY TOP MATERIAL & LUXURY BRANDS
        </span>
      </div>

      {status === "loading" ? (
        <div className="max-w-5xl mx-auto px-4 flex items-center justify-center gap-6 py-2">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-5 w-24 rounded bg-neutral-100 animate-pulse" />
          ))}
        </div>
      ) : status === "error" ? (
        <div className="max-w-md mx-auto px-4 py-2 text-center flex items-center justify-center gap-3">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="text-xs text-neutral-600">Unable to load partner brands.</span>
          <button
            type="button"
            onClick={() => fetchLatest({ background: false, forceRefresh: true })}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
      <div className="relative w-full overflow-hidden flex whitespace-nowrap mask-radial-edges">
        <div className="flex animate-marquee items-center gap-8 sm:gap-12 lg:gap-16 shrink-0 py-2">
          {marqueeItems.map((brand, i) => (
            <div
              key={`${brand.name}-${i}`}
              className="flex items-center gap-2 group cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
            >
              <span className="text-sm sm:text-base font-black tracking-widest text-neutral-800 font-mono group-hover:text-rose-600 transition-colors">
                {brand.name}
              </span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500 font-mono">
                {brand.category}
              </span>
            </div>
          ))}
        </div>
      </div>
      )}
    </section>
  );
}
