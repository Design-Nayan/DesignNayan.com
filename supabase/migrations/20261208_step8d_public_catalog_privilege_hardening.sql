-- =============================================================================
-- DESIGN NAYAN — STEP 8D: PUBLIC CATALOG TABLE PRIVILEGE HARDENING
-- Target: Supabase project zchdpeusdfkuyefqccpl (PostgreSQL 17.11)
-- Scope:  Strictly the 10 public catalog tables. Preserves RLS policies,
--         public SELECT, service_role, and postgres owner privileges.
--         Does NOT alter global default privileges, other tables, RPCs,
--         sequences, views, triggers, or Storage.
-- =============================================================================

BEGIN;

REVOKE ALL ON TABLE
  public.build_services,
  public.building_materials,
  public.creators,
  public.partner_brands,
  public.projects,
  public.site_settings,
  public.stay_hotels,
  public.stay_rentals,
  public.studio_services,
  public.testimonials
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.build_services,
  public.building_materials,
  public.creators,
  public.partner_brands,
  public.projects,
  public.site_settings,
  public.stay_hotels,
  public.stay_rentals,
  public.studio_services,
  public.testimonials
TO anon, authenticated;

COMMIT;
