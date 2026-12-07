import { HomeView } from "@/modules/home/HomeView";
import {
  getSiteSettingsFromDB,
  getProjectsFromDB,
  getTestimonialsFromDB,
  getPartnerBrandsFromDB,
  getStudioServicesFromDB,
  getBuildServicesFromDB,
} from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export default async function HomePage() {
  const [settings, dbProjects, dbTestimonials, dbBrands, dbStudioServices, dbBuildServices] =
    await Promise.all([
      getSiteSettingsFromDB(),
      getProjectsFromDB(),
      getTestimonialsFromDB(),
      getPartnerBrandsFromDB(),
      getStudioServicesFromDB(),
      getBuildServicesFromDB(),
    ]);

  if (
    dbProjects === null ||
    dbTestimonials === null ||
    dbBrands === null ||
    dbStudioServices === null ||
    dbBuildServices === null
  ) {
    throw new Error("HOME_CATALOG_DATA_UNAVAILABLE");
  }

  return (
    <HomeView
      processSteps={settings?.about?.processSteps}
      initialProjects={createServerHydratedList(dbProjects)}
      initialTestimonials={createServerHydratedList(dbTestimonials)}
      initialBrands={createServerHydratedList(dbBrands)}
      initialStudioServices={createServerHydratedList(dbStudioServices)}
      initialBuildServices={createServerHydratedList(dbBuildServices)}
    />
  );
}
