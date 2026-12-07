import type { Metadata } from "next";
import { PortfolioView } from "@/modules/portfolio";
import { getProjectsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Portfolio & Selected Works",
  description:
    "Browse Design Nayan's curated portfolio of architecture, civil construction, interior design, 3D rendering, branding, and digital web development projects.",
};

export default async function PortfolioPage() {
  const dbProjects = await getProjectsFromDB();
  if (dbProjects === null) {
    throw new Error("PORTFOLIO_CATALOG_UNAVAILABLE");
  }

  return <PortfolioView initialProjects={createServerHydratedList(dbProjects)} />;
}
