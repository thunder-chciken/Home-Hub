export type ProPlan = "basic" | "featured" | "spotlight";
export type ProReview = "waiting" | "approved" | "removed";

export type ProBusiness = {
  id: string;
  /** Stats key for the anonymous advertiser beacon. Never changes. */
  slug: string;
  name: string;
  trade: string;
  phone: string;
  email: string;
  website: string;
  googleUrl: string;
  description: string;
  services: string[];
  /** Town slugs, e.g. "broken-arrow". */
  towns: string[];
  licenseNumber: string;
  insured: boolean;
  adUrl: string | null;
  logoUrl: string | null;
  plan: ProPlan;
  review: ProReview;
  createdAt: string;
};

export type ProInput = Pick<
  ProBusiness,
  | "name"
  | "trade"
  | "phone"
  | "email"
  | "website"
  | "googleUrl"
  | "description"
  | "services"
  | "towns"
  | "licenseNumber"
  | "insured"
  | "plan"
>;

/** Trades a business can list under, in the order the picker shows them. */
export const TRADES = [
  "Plumbing",
  "Electrical",
  "HVAC",
  "Roofing",
  "Remodeling",
  "Painting",
  "Landscaping",
  "Handyman",
  "Pest Control",
  "Garage Doors",
  "Cleaning",
  "Fencing",
  "Concrete",
  "Flooring",
  "Windows & Doors",
  "Junk Removal",
] as const;

export const PLAN_NAMES: Record<ProPlan, string> = {
  basic: "Basic",
  featured: "Featured",
  spotlight: "Spotlight",
};

/** Same tints as the plan cards on /advertise. */
export const PLAN_TINTS: Record<ProPlan, string> = {
  basic: "#007aff",
  featured: "#34c759",
  spotlight: "#7d3cf0",
};

export function planFromParam(v: string | undefined | null): ProPlan {
  if (v === "featured" || v === "spotlight") return v;
  return "basic";
}
