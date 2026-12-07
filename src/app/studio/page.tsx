import { Suspense } from "react";
import type { Metadata } from "next";
import { StudioView } from "@/modules/studio";
import { getStudioServicesFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Studio Services",
  description:
    "Explore Design Nayan Studio services including 3D rendering, floor planning, interior and exterior design, architecture, branding, video editing, website design, and digital marketing.",
};

export default async function StudioPage() {
  const dbServices = await getStudioServicesFromDB();
  if (dbServices === null) {
    throw new Error("STUDIO_CATALOG_UNAVAILABLE");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <StudioView initialServices={createServerHydratedList(dbServices)} />
    </Suspense>
  );
}
