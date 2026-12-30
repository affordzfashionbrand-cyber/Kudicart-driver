/**
 * KudiCart Driver App - Map Provider Configuration
 *
 * Standard map provider configuration adhering to:
 * - AGENTS.md § 4: Google Maps Platform (D-021)
 * - SPEC.md § 3: Directions display and navigation
 *
 * Google Maps Platform is the sole map provider (D-021).
 */

export const MAPS_CONFIG = {
  provider: 'google',

  // Primary: Google Maps Platform standard road tiles
  googleTilesUrl: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
  googleSubdomains: ['mt0', 'mt1', 'mt2', 'mt3'],

  // Runtime coordinates and road geometry are resolved from the order & Routes API
  defaultHub: null as { name: string; lat: number; lng: number } | null,
  defaultDestination: null as { name: string; lat: number; lng: number } | null,
  defaultRouteWaypoints: [] as [number, number][],

  routeColor: '#FF5A1F', // Brand Signal Orange
  routeWidth: 5,
};
