import type { Metadata } from "next";
import { StayView } from "@/modules/stay";
import { getStayRentalsFromDB, getStayHotelsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Stay & Property Listings",
  description:
    "Discover verified rental apartments, builder floors, residential villas, vacation homes, and boutique hotels across Guwahati and Northeast India.",
};

export default async function StayPage() {
  const [dbRentals, dbHotels] = await Promise.all([
    getStayRentalsFromDB(),
    getStayHotelsFromDB(),
  ]);

  if (dbRentals === null || dbHotels === null) {
    throw new Error("STAY_CATALOG_UNAVAILABLE");
  }

  return (
    <StayView
      initialRentals={createServerHydratedList(dbRentals)}
      initialHotels={createServerHydratedList(dbHotels)}
    />
  );
}
