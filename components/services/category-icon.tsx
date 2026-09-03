import {
  Bug,
  Droplets,
  Hammer,
  House,
  Leaf,
  PaintRoller,
  ThermometerSun,
  Trash2,
  Warehouse,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Maps a category's stored `iconKey` to a concrete icon.
 *
 * The database stores a stable key, never a component name, so the icon set can
 * be swapped without a data migration. Unknown keys fall back rather than
 * throwing — a category is more useful without its icon than not at all.
 */
const iconsByKey: Record<string, LucideIcon> = {
  hvac: ThermometerSun,
  electrical: Zap,
  plumbing: Droplets,
  roofing: House,
  lawn: Leaf,
  garage: Warehouse,
  handyman: Hammer,
  painting: PaintRoller,
  junk: Trash2,
  pest: Bug,
};

export function CategoryIcon({ iconKey, className }: { iconKey: string; className?: string }) {
  const Icon = iconsByKey[iconKey] ?? Hammer;
  return <Icon aria-hidden="true" className={cn("size-5", className)} />;
}
