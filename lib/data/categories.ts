import type { ServiceCategory } from "@/lib/types";

/**
 * The ten launch categories (spec §6).
 *
 * Copy here is editorial, not promotional: it describes what the work usually
 * involves and what a homeowner should ask about. It makes no claim about any
 * particular business, and it deliberately avoids stating specific municipal
 * code requirements — permit rules change, so the copy tells the reader to
 * confirm who is pulling the permit rather than asserting the rule.
 */
export const serviceCategories: readonly ServiceCategory[] = [
  {
    id: "cat-hvac",
    name: "Air Conditioning & Heating",
    slug: "air-conditioning-heating",
    shortDescription: "Repairs, tune-ups, and system replacement for North Texas summers.",
    longDescription:
      "Cooling runs hard and long in Plano, so air conditioning is the service homeowners here call about most. Requests in this category cover emergency repairs, seasonal tune-ups, thermostat and duct work, and full system replacement. Peak demand runs from June through September — if your system is already struggling in May, that is the cheapest time to deal with it.",
    iconKey: "hvac",
    displayOrder: 1,
    isActive: true,
    seoTitle: "AC & Heating Services in Plano, TX",
    seoDescription:
      "Describe your air conditioning or heating job and we'll connect you with up to three local Plano providers. Free to homeowners, and your request stays private.",
    faqs: [
      {
        question: "When should I ask for a tune-up rather than a repair?",
        answer:
          "If the system still cools but runs longer than it used to, a seasonal tune-up is usually the right first call. Ask for a repair when the unit short-cycles, freezes over, trips a breaker, or stops cooling entirely.",
      },
      {
        question: "Repair or replace?",
        answer:
          "There is no universal rule, but age, refrigerant type and the cost of the repair relative to a new system are the three things worth asking each provider about. Ask for both options in writing so you can compare them.",
      },
      {
        question: "What should a quote include?",
        answer:
          "Equipment make and model, the labour warranty, the manufacturer warranty, who registers that warranty, and whether a permit is required and who pulls it.",
      },
    ],
  },
  {
    id: "cat-electrical",
    name: "Electrical",
    slug: "electrical",
    shortDescription: "Panel work, wiring, lighting, EV chargers, and safety inspections.",
    longDescription:
      "Electrical requests range from a single dead outlet to a panel upgrade or an EV charger install. This is licensed work in Texas, so it is worth confirming licence details before anyone opens a panel. Older Plano homes sometimes need a service upgrade before they can support modern loads like a car charger or a heat pump.",
    iconKey: "electrical",
    displayOrder: 2,
    isActive: true,
    seoTitle: "Electricians in Plano, TX",
    seoDescription:
      "Tell us about your electrical job and we'll share it with up to three relevant Plano electricians. Your request is never published publicly.",
    faqs: [
      {
        question: "What should I check before hiring an electrician?",
        answer:
          "Ask for the Texas electrical licence number and confirm it yourself with the Texas Department of Licensing and Regulation. We show which credential documents our team has reviewed, but you should always verify the licence directly.",
      },
      {
        question: "Do I need a permit?",
        answer:
          "Panel changes, service upgrades and new circuits typically require one. Ask the provider directly whether a permit is needed and who is responsible for pulling it — the answer belongs in the quote, not in a conversation you half remember.",
      },
    ],
  },
  {
    id: "cat-plumbing",
    name: "Plumbing",
    slug: "plumbing",
    shortDescription: "Leaks, drains, water heaters, slab leaks, and fixture installation.",
    longDescription:
      "Plumbing covers everything from a running toilet to a suspected slab leak. North Texas clay soil moves a great deal between wet and dry seasons, which is hard on buried lines, so slab leaks and foundation-related plumbing problems are a recurring local issue. Hard freezes are infrequent but do happen, and burst-pipe calls spike when they do.",
    iconKey: "plumbing",
    displayOrder: 3,
    isActive: true,
    seoTitle: "Plumbers in Plano, TX",
    seoDescription:
      "Describe your plumbing problem and we'll connect you with up to three local Plano plumbers. No public listing of your address or contact details.",
    faqs: [
      {
        question: "How do I know if I have a slab leak?",
        answer:
          "Common signs are an unexplained jump in the water bill, a warm patch on the floor, the sound of running water with everything off, or the meter still turning when nothing is in use. A plumber can confirm it with leak detection equipment.",
      },
      {
        question: "Is this an emergency?",
        answer:
          "Treat active flooding, sewage backing up, or no water at all as urgent. If you can shut off the affected fixture and the rest of the house works, mark the request as 'soon' instead — you will usually get better pricing.",
      },
    ],
  },
  {
    id: "cat-roofing",
    name: "Roofing",
    slug: "roofing",
    shortDescription: "Storm and hail damage, leak repairs, inspections, and replacement.",
    longDescription:
      "Spring storms bring hail to North Texas most years, and roofing is the category where careful hiring matters most. After a significant storm, out-of-area crews arrive quickly and disappear just as quickly. Providers in this directory are businesses that say they serve Plano; we show what credential documents we have reviewed, and we recommend you also confirm anything important yourself before signing.",
    iconKey: "roofing",
    displayOrder: 4,
    isActive: true,
    seoTitle: "Roofing Contractors in Plano, TX",
    seoDescription:
      "Hail damage, leaks or a full replacement — describe the job and we'll connect you with up to three Plano roofing providers.",
    faqs: [
      {
        question: "Should I sign anything at the door after a hailstorm?",
        answer:
          "No. Take the time to get more than one assessment, and be cautious with any agreement that assigns your insurance claim or benefits to the contractor. Read what you are signing, and ask for a copy.",
      },
      {
        question: "Who talks to my insurer?",
        answer:
          "You do. A contractor can document damage and meet an adjuster, but be wary of anyone offering to handle the claim on your behalf or to cover your deductible.",
      },
    ],
  },
  {
    id: "cat-lawn",
    name: "Lawn Care & Landscaping",
    slug: "lawn-care-landscaping",
    shortDescription: "Mowing, irrigation, tree work, cleanups, and landscape design.",
    longDescription:
      "This category covers recurring mowing and maintenance as well as one-off projects — irrigation repairs, tree trimming, bed rebuilds, sod and drainage work. Summer heat and periodic watering restrictions shape a lot of decisions here, so it is worth asking providers what they recommend for the specific grass and exposure you have.",
    iconKey: "lawn",
    displayOrder: 5,
    isActive: true,
    seoTitle: "Lawn Care & Landscaping in Plano, TX",
    seoDescription:
      "Recurring mowing or a one-off landscaping project — tell us what you need and we'll connect you with up to three Plano providers.",
    faqs: [
      {
        question: "Recurring service or a one-off visit?",
        answer:
          "Say which in your request. Recurring mowing is usually quoted per visit with a seasonal schedule; cleanups, irrigation repairs and installs are quoted per project.",
      },
      {
        question: "What about watering restrictions?",
        answer:
          "Restrictions in North Texas change with conditions and by provider of water service. Check the current rules with the City of Plano rather than relying on what was true last season.",
      },
    ],
  },
  {
    id: "cat-garage-doors",
    name: "Garage Doors",
    slug: "garage-doors",
    shortDescription: "Spring and opener repairs, off-track doors, and replacement.",
    longDescription:
      "Most garage door calls are springs, cables, rollers or openers. Broken torsion springs are the classic one — the door suddenly weighs far more than the opener can lift. This is genuinely dangerous work to attempt yourself; springs hold a great deal of stored energy.",
    iconKey: "garage",
    displayOrder: 6,
    isActive: true,
    seoTitle: "Garage Door Repair in Plano, TX",
    seoDescription:
      "Broken spring, failed opener or a door off its track — describe the problem and we'll connect you with up to three Plano garage door providers.",
    faqs: [
      {
        question: "Can I replace a spring myself?",
        answer:
          "We strongly recommend against it. Torsion springs store enough energy to cause serious injury, and the tools and technique are specific to the job.",
      },
      {
        question: "One spring or both?",
        answer:
          "If a door has two springs of the same age and one fails, most providers will recommend replacing both. Ask for the price either way so you can decide.",
      },
    ],
  },
  {
    id: "cat-handyman",
    name: "Handyman & Remodeling",
    slug: "handyman-remodeling",
    shortDescription: "Small repairs, carpentry, drywall, and kitchen or bath remodels.",
    longDescription:
      "This category spans two quite different jobs: a punch list of small repairs, and a planned remodel. Both are welcome, but they are scoped very differently. If you have a list of small things, say so and list them — providers can often batch them into a single visit and price the whole list at once.",
    iconKey: "handyman",
    displayOrder: 7,
    isActive: true,
    seoTitle: "Handyman & Remodeling Services in Plano, TX",
    seoDescription:
      "From a punch list of small repairs to a full remodel — describe the work and we'll connect you with up to three Plano providers.",
    faqs: [
      {
        question: "How should I describe a punch list?",
        answer:
          "List every item, even the small ones, and add photos. A provider who can see the whole list up front can quote it properly instead of re-pricing on the day.",
      },
      {
        question: "What about larger remodels?",
        answer:
          "For structural changes, plumbing or electrical relocation, ask each provider who is pulling permits, who the subcontractors are, and how change orders are priced before work starts.",
      },
    ],
  },
  {
    id: "cat-painting",
    name: "Painting",
    slug: "painting",
    shortDescription: "Interior and exterior painting, cabinets, and surface prep.",
    longDescription:
      "Painting requests split into interior work, exterior work, and cabinet refinishing. Exterior painting in North Texas is as much about prep and timing as it is about paint: heat, sun exposure and summer humidity all affect when the work should be scheduled and how long it lasts.",
    iconKey: "painting",
    displayOrder: 8,
    isActive: true,
    seoTitle: "House Painters in Plano, TX",
    seoDescription:
      "Interior, exterior or cabinet painting — tell us about the job and we'll connect you with up to three Plano painting providers.",
    faqs: [
      {
        question: "What should a painting quote spell out?",
        answer:
          "Surface preparation, the number of coats, the specific product and finish, what is masked or moved, and what happens to trim, ceilings and hardware. Prep is where quotes differ most.",
      },
      {
        question: "How many rooms should I include in one request?",
        answer:
          "As many as you actually want painted. Providers price the whole job, and splitting it across requests usually costs you more.",
      },
    ],
  },
  {
    id: "cat-junk",
    name: "Junk Removal",
    slug: "junk-removal",
    shortDescription: "Hauling, garage and estate cleanouts, and debris removal.",
    longDescription:
      "Junk removal covers single-item pickups, garage and attic cleanouts, estate clearances, and construction debris. Pricing is usually by volume, so photographs of the pile make a real difference to quote accuracy. Some materials — paint, chemicals, tyres, electronics — are handled separately, so mention them up front.",
    iconKey: "junk",
    displayOrder: 9,
    isActive: true,
    seoTitle: "Junk Removal in Plano, TX",
    seoDescription:
      "Cleanouts, hauling and debris removal — describe what needs to go and we'll connect you with up to three Plano providers.",
    faqs: [
      {
        question: "How is junk removal priced?",
        answer:
          "Usually by the volume the load takes up in the truck, sometimes with extra charges for heavy materials or stairs. Photos help providers quote accurately without a site visit.",
      },
      {
        question: "What cannot be taken?",
        answer:
          "Hazardous materials such as paint, solvents and chemicals are generally handled through separate disposal channels. Mention anything like this in your request so providers can tell you what they can and cannot accept.",
      },
    ],
  },
  {
    id: "cat-pest",
    name: "Pest Control",
    slug: "pest-control",
    shortDescription: "Termites, rodents, ants, mosquitoes, and recurring treatment plans.",
    longDescription:
      "Pest control requests are either a specific active problem or a recurring preventative plan. Termites are the one worth treating as urgent — the inspection and the treatment are quite different services from general pest control, so say which you are asking about.",
    iconKey: "pest",
    displayOrder: 10,
    isActive: true,
    seoTitle: "Pest Control in Plano, TX",
    seoDescription:
      "Termites, rodents, ants or a recurring plan — describe the problem and we'll connect you with up to three Plano pest control providers.",
    faqs: [
      {
        question: "One-off treatment or a recurring plan?",
        answer:
          "Say which you want. Recurring plans are quoted per visit on a schedule; a specific infestation is usually an inspection followed by a treatment quote.",
      },
      {
        question: "What should I ask about products used?",
        answer:
          "Ask what is being applied, the re-entry interval, and what precautions apply to children and pets. A provider should be able to give you the product label on request.",
      },
    ],
  },
] as const;

const bySlug = new Map(serviceCategories.map((category) => [category.slug, category]));

export function getActiveCategories(): readonly ServiceCategory[] {
  return serviceCategories
    .filter((category) => category.isActive)
    .toSorted((a, b) => a.displayOrder - b.displayOrder);
}

export function getCategoryBySlug(slug: string): ServiceCategory | undefined {
  const category = bySlug.get(slug);
  return category?.isActive ? category : undefined;
}

/** The six categories surfaced on the homepage (spec §8). */
export function getPopularCategories(): readonly ServiceCategory[] {
  return getActiveCategories().slice(0, 6);
}
