import React, { Suspense } from "react";
import type { Metadata } from "next";
import { RentalsCatalogView } from "@/modules/stay";
import { getStayRentalsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Rental Properties & Apartments",
  description:
    "Browse verified 1, 2, 3, and 4 BHK rental apartments, builder floors, and residential villas across Guwahati and Northeast India.",
};

export default async function RentalsPage() {
  const dbRentals = await getStayRentalsFromDB();
  if (dbRentals === null) {
    throw new Error("RENTALS_CATALOG_UNAVAILABLE");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center">Loading rentals...</div>}>
      <RentalsCatalogView initialRentals={createServerHydratedList(dbRentals)} />
    </Suspense>
  );
}
