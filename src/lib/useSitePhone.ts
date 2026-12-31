"use client";

import { usePathname } from "next/navigation";
import { site } from "@/lib/content";

/** Ad landing pages, e.g. /lp-bathroom-renovation-toronto or /kitchen-renovation-markham (not /kitchen-renovation/markham). */
const AD_LANDING_PATH = /^\/(lp-|(basement|bathroom|home|kitchen)-renovation-)/;

/** Phone number for shared components: the ads number on ad landing pages, the main number everywhere else. */
export function useSitePhone(): string {
  return AD_LANDING_PATH.test(usePathname() || "") ? site.phoneAds : site.phone;
}
