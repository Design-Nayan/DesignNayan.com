import { Metadata } from "next";
import { CreatorsView } from "@/modules/creators";
import { getCreatorsFromDB, getSiteSettingsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Creators Talent Network",
  description:
    "Explore and hire top-tier creators for your brand campaigns. Vetted talent, 4K viral short-form, cinematic commercials, and 100% commercial IP clearance.",
};

export default async function CreatorsPage() {
  const [dbCreators, settings] = await Promise.all([
    getCreatorsFromDB(),
    getSiteSettingsFromDB(),
  ]);

  if (dbCreators === null) {
    throw new Error("CREATORS_CATALOG_UNAVAILABLE");
  }

  return (
    <CreatorsView
      initialCreators={createServerHydratedList(dbCreators)}
      initialTopCreatorIds={settings?.topCreatorIds ?? null}
    />
  );
}
