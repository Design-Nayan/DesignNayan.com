import React, { Suspense } from "react";
import type { Metadata } from "next";
import { HotelsCatalogView } from "@/modules/stay";
import { getStayHotelsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Vacation Homes & Boutique Hotels",
  description:
    "Explore curated vacation homes, architectural homestays, luxury resorts, and boutique hotels across Guwahati and Northeast India.",
};

export default async function HotelsPage() {
  const dbHotels = await getStayHotelsFromDB();
  if (dbHotels === null) {
    throw new Error("HOTELS_CATALOG_UNAVAILABLE");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center">Loading properties...</div>}>
      <HotelsCatalogView initialHotels={createServerHydratedList(dbHotels)} />
    </Suspense>
  );
}
