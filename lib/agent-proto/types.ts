/**
 * Realtor panel: the shapes the app works with. Stored in Supabase
 * (migration 0016_agent_listings.sql); see store.ts for the mapping.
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
  /** Object name in the 'agent-media' bucket; null until uploaded. */
  path: string | null;
  /** Public URL once saved, or an object URL for a photo not uploaded yet. */
  url: string;
  /** WebP waiting to upload (longest side at most 2048px); null once saved. */
  blob: Blob | null;
  width: number;
  height: number;
};

export type Agent = {
  /** The agent's user id. */
  id: string;
  fullName: string;
  email: string;
  phone: string;
  /** Oklahoma Real Estate Commission license number. */
  licenseNumber: string;
  /** Must appear on every listing (OREC rule 605:10-9-4). */
  brokerage: string;
  bio: string;
  headshotUrl: string | null;
  /** Set by the Home Hub team after checking the OREC public lookup. */
  verified: boolean;
  createdAt: string;
};

export type Listing = {
  /** RESO ListingKey (the row id). */
  ListingKey: string;
  agentId: string;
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
  /** When the listing comes down for good (180 days, renewable). */
  expiresAt?: string;
};

/** How long a listing stays up without the agent confirming it. */
export const FRESH_DAYS = 14;
/** How long a listing runs before it is deleted (about six months). */
export const LISTING_DAYS = 180;
/** The agent is emailed this many days before it comes down. */
export const LISTING_NOTICE_DAYS = 14;
/** How long a sold home stays on the site. */
export const SOLD_DAYS = 30;
export const MAX_PHOTOS = 40;
