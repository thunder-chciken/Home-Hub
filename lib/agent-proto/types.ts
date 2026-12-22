/**
 * Realtor panel prototype: the shapes it stores.
 *
 * Field names follow the RESO Data Dictionary (ListPrice, BedroomsTotal,
 * StandardStatus…) so that when listings move into Supabase, or arrive from an
 * MLS feed through MLS Technology, the columns line up with no renaming.
 * Council vote, 2026-12-21: realtor-panel verdict, item I-16.
 */

export type StandardStatus = "Active" | "Pending" | "Closed";

/** Home Hub's own moderation state, separate from the market status. */
export type ReviewState = "waiting" | "approved" | "removed";

export type PropertyType = "Single family" | "Townhome" | "Condo" | "Land" | "Multi-family";

export const PROPERTY_TYPES: readonly PropertyType[] = [
  "Single family",
  "Townhome",
  "Condo",
  "Land",
  "Multi-family",
];

export type ListingPhoto = {
  id: string;
  /** WebP, longest side at most 2048px. */
  blob: Blob;
  width: number;
  height: number;
};

export type Agent = {
  id: "me";
  fullName: string;
  email: string;
  phone: string;
  /** Oklahoma Real Estate Commission license number. */
  licenseNumber: string;
  /** Must appear on every listing (OREC rule 605:10-9-4). */
  brokerage: string;
  bio: string;
  headshot: Blob | null;
  /** Set by the Home Hub team after checking the OREC public lookup. */
  verified: boolean;
  createdAt: string;
};

export type Listing = {
  /** RESO ListingKey. */
  ListingKey: string;
  /** RESO ListingId: the MLS number, once there is one. */
  ListingId: string;
  UnparsedAddress: string;
  /** Home Hub town slug, e.g. "broken-arrow". */
  town: string;
  PostalCode: string;
  ListPrice: number;
  BedroomsTotal: number;
  BathroomsTotalInteger: number;
  LivingArea: number;
  LotSizeAcres: number | null;
  YearBuilt: number | null;
  PropertyType: PropertyType;
  PublicRemarks: string;
  StandardStatus: StandardStatus;
  /** When it went Pending or Closed; Closed listings drop off after 30 days. */
  StatusChangeTimestamp: string;
  VirtualTourURLUnbranded: string;
  /** YouTube or Vimeo link. */
  videoUrl: string;
  /** ISO date (yyyy-mm-dd) plus local times, or empty. */
  openHouseDate: string;
  openHouseStart: string;
  openHouseEnd: string;
  photos: ListingPhoto[];
  /** Seller's written OK and the broker's approval, confirmed by the agent. */
  sellerConsentAt: string;
  review: ReviewState;
  ModificationTimestamp: string;
  /** Last time the agent confirmed the home is still available. */
  confirmedAt: string;
  createdAt: string;
};

/** How long a listing stays up without the agent confirming it. */
export const FRESH_DAYS = 14;
/** How long a sold home stays on the site. */
export const SOLD_DAYS = 30;
export const MAX_PHOTOS = 40;
