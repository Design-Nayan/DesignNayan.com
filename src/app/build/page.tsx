import { Suspense } from "react";
import type { Metadata } from "next";
import { BuildView } from "@/modules/build";
import { getBuildServicesFromDB, getMaterialsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Build & Civil Construction",
  description:
    "Nayan Constructions civil execution, RCC work, wholesale building materials, BOQ cost estimation, and site project management in Guwahati and Assam.",
};

export default async function BuildPage() {
  const [dbServices, dbMaterials] = await Promise.all([
    getBuildServicesFromDB(),
    getMaterialsFromDB(),
  ]);

  if (dbServices === null || dbMaterials === null) {
    throw new Error("BUILD_CATALOG_UNAVAILABLE");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <BuildView
        initialServices={createServerHydratedList(dbServices)}
        initialMaterials={createServerHydratedList(dbMaterials)}
      />
    </Suspense>
  );
}
