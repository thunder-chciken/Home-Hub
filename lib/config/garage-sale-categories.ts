/**
 * Item categories offered as garage-sale browsing filters.
 *
 * Plain configuration rather than a database read: the list is short, stable,
 * and needed by the seed script — which runs in Node and cannot import a
 * `server-only` module.
 */
export const garageSaleItemCategories = [
  "Furniture",
  "Kids & baby",
  "Clothing",
  "Books",
  "Tools",
  "Home decor",
  "Kitchen",
  "Sporting goods",
  "Electronics",
  "Garden & outdoor",
  "Collectibles",
] as const;
