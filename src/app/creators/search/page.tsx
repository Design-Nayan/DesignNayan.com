import { Suspense } from "react";
import { Metadata } from "next";
import { CreatorsSearchView } from "@/modules/creators/CreatorsSearchView";
import { getCreatorsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Search Creators Network",
  description:
    "Search and discover vetted creators for your brand campaign. Filter by niche, category, format, and reach across luxury fashion, viral UGC, 3D motion, and CGI.",
};

export default async function CreatorsSearchPage() {
  const dbCreators = await getCreatorsFromDB();
  if (dbCreators === null) {
    throw new Error("CREATORS_SEARCH_UNAVAILABLE");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fcfcfb]" />}>
      <CreatorsSearchView initialCreators={createServerHydratedList(dbCreators)} />
    </Suspense>
  );
}
