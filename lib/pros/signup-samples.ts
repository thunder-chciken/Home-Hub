/**
 * Pre-filled answers for the practice sign-up at /pros/signup, one made-up
 * business per trade, so every screen can be clicked straight through.
 * None of these are real companies. Nothing here is saved anywhere.
 */

export type TradeSample = {
  trade: string;
  icon:
    | "Droplets"
    | "Zap"
    | "Fan"
    | "House"
    | "Hammer"
    | "Paintbrush"
    | "Trees"
    | "Wrench"
    | "Bug"
    | "DoorClosed"
    | "Sparkles"
    | "Fence";
  name: string;
  /** A second, similar-sounding listing for the "find your business" step. */
  lookalike: string;
  phone: string;
  description: string;
  services: string[];
  license: string;
  photo: string;
};

export const TRADE_SAMPLES: TradeSample[] = [
  {
    trade: "Plumbing",
    icon: "Droplets",
    name: "Sooner State Plumbing",
    lookalike: "Sooner Plumbing & Drain",
    phone: "(918) 555-0187",
    description: "Leaks, water heaters and repipes. Same-day service across Broken Arrow.",
    services: [
      "Leak repair",
      "Water heaters",
      "Drain cleaning",
      "Repipes",
      "Toilets & faucets",
      "Sewer lines",
      "Gas lines",
      "Water softeners",
    ],
    license: "OK-PL-104233",
    photo: "/broken-arrow/ad-plumbing.jpg",
  },
  {
    trade: "Electrical",
    icon: "Zap",
    name: "Arrow Bright Electric",
    lookalike: "Bright Arrow Electrical",
    phone: "(918) 555-0142",
    description: "Panel upgrades, lighting and EV chargers, done right the first time.",
    services: [
      "Panel upgrades",
      "Lighting",
      "EV chargers",
      "Outlets & switches",
      "Ceiling fans",
      "Generators",
      "Whole-home rewire",
      "Inspections",
    ],
    license: "OK-EL-220981",
    photo: "/broken-arrow/ad-electrical.jpg",
  },
  {
    trade: "HVAC",
    icon: "Fan",
    name: "Kenosha Heating & Air",
    lookalike: "Kenosha Air Services",
    phone: "(918) 555-0176",
    description: "AC repair, furnaces and tune-ups. We answer the phone on hot days.",
    services: [
      "AC repair",
      "Furnace repair",
      "New systems",
      "Tune-ups",
      "Duct cleaning",
      "Heat pumps",
      "Thermostats",
      "Air quality",
    ],
    license: "OK-MH-331207",
    photo: "/broken-arrow/ad-hvac.jpg",
  },
  {
    trade: "Roofing",
    icon: "House",
    name: "Redbud Roofing Co.",
    lookalike: "Redbud Roof & Gutter",
    phone: "(918) 555-0163",
    description: "Roof replacements and storm repairs. Free inspections after hail.",
    services: [
      "Roof replacement",
      "Storm & hail repair",
      "Inspections",
      "Gutters",
      "Leak repair",
      "Insurance claims",
      "Metal roofs",
      "Skylights",
    ],
    license: "OK-RF-080455",
    photo: "/broken-arrow/ad-roofing.jpg",
  },
  {
    trade: "Remodeling",
    icon: "Hammer",
    name: "Battle Creek Remodeling",
    lookalike: "Battle Creek Builders",
    phone: "(918) 555-0129",
    description: "Kitchens, baths and additions, start to finish with one crew.",
    services: [
      "Kitchens",
      "Bathrooms",
      "Additions",
      "Basements",
      "Flooring",
      "Decks & patios",
      "Whole-home",
      "Cabinets",
    ],
    license: "",
    photo: "/broken-arrow/house-3.jpg",
  },
  {
    trade: "Painting",
    icon: "Paintbrush",
    name: "Fresh Coat Broken Arrow",
    lookalike: "Fresh Coat Painters",
    phone: "(918) 555-0118",
    description: "Interior and exterior painting with clean lines and clean floors.",
    services: [
      "Interior",
      "Exterior",
      "Cabinets",
      "Decks & fences",
      "Drywall repair",
      "Wallpaper removal",
      "Commercial",
      "Color help",
    ],
    license: "",
    photo: "/broken-arrow/ad-painting.jpg",
  },
  {
    trade: "Landscaping",
    icon: "Trees",
    name: "Tallgrass Lawn & Landscape",
    lookalike: "Tallgrass Yard Co.",
    phone: "(918) 555-0130",
    description: "Weekly mowing, beds and sprinklers. One call for the whole yard.",
    services: [
      "Mowing",
      "Flower beds",
      "Sprinklers",
      "Tree trimming",
      "Sod",
      "Leaf cleanup",
      "Hardscapes",
      "Lighting",
    ],
    license: "",
    photo: "/broken-arrow/house-5.jpg",
  },
  {
    trade: "Handyman",
    icon: "Wrench",
    name: "Honey-Do Handyman",
    lookalike: "Honey-Do Home Repair",
    phone: "(918) 555-0151",
    description: "The small jobs on your list: doors, drywall, shelves, fixtures.",
    services: [
      "Drywall",
      "Doors",
      "TV mounting",
      "Shelves",
      "Fixtures",
      "Caulking",
      "Fence repair",
      "Assembly",
    ],
    license: "",
    photo: "/broken-arrow/house-2.jpg",
  },
  {
    trade: "Pest Control",
    icon: "Bug",
    name: "Green Country Pest",
    lookalike: "Green Country Exterminating",
    phone: "(918) 555-0194",
    description: "Ants, termites and spiders, with pet-safe treatments.",
    services: [
      "General pests",
      "Termites",
      "Mosquitoes",
      "Rodents",
      "Bed bugs",
      "Wildlife",
      "Quarterly plans",
      "Inspections",
    ],
    license: "OK-PC-559310",
    photo: "/broken-arrow/house-1.jpg",
  },
  {
    trade: "Garage Doors",
    icon: "DoorClosed",
    name: "Liberty Garage Doors",
    lookalike: "Liberty Door & Opener",
    phone: "(918) 555-0105",
    description: "Springs, openers and new doors, usually fixed the same day.",
    services: [
      "Spring repair",
      "Openers",
      "New doors",
      "Cables & rollers",
      "Tune-ups",
      "Keypads",
      "Smart openers",
      "Commercial",
    ],
    license: "",
    photo: "/broken-arrow/house-4.jpg",
  },
  {
    trade: "Cleaning",
    icon: "Sparkles",
    name: "Spotless BA Cleaning",
    lookalike: "Spotless Home Services",
    phone: "(918) 555-0110",
    description: "Weekly and move-out cleaning by the same trusted team.",
    services: [
      "Weekly cleaning",
      "Deep cleaning",
      "Move-out",
      "Windows",
      "Carpets",
      "Post-construction",
      "Offices",
      "Laundry",
    ],
    license: "",
    photo: "/broken-arrow/house-6.jpg",
  },
  {
    trade: "Fencing",
    icon: "Fence",
    name: "Cross Timbers Fence",
    lookalike: "Cross Timbers Fence & Deck",
    phone: "(918) 555-0122",
    description: "Wood, iron and vinyl fences, built straight and built to last.",
    services: [
      "Wood fences",
      "Iron fences",
      "Vinyl fences",
      "Gates",
      "Repairs",
      "Staining",
      "Pool fences",
      "Decks",
    ],
    license: "",
    photo: "/broken-arrow/house-1.jpg",
  },
];
