import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/ui/policy-page";

export const metadata: Metadata = {
  title: "Garage Sale Rules",
  description:
    "What you can post, how address reveal works, and when a garage-sale listing expires.",
  alternates: { canonical: "/garage-sale-rules" },
};

export default function GarageSaleRulesPage() {
  return (
    <PolicyPage
      title="Garage-sale rules"
      href="/garage-sale-rules"
      lastUpdated="2 September 2026"
      summary="Posting a sale means putting your address on the internet. These rules exist to make that as safe as we can."
    >
      <h2>Who can post</h2>
      <ul>
        <li>The sale must be at a residential address in Texas or Oklahoma.</li>
        <li>You must verify your email address before a listing is published.</li>
        <li>
          Post your own sale, or one you have permission to post. Do not post someone else&rsquo;s
          address.
        </li>
      </ul>

      <h2>How your address is handled</h2>
      <p>This is the part that matters most, so it is worth reading carefully.</p>
      <ul>
        <li>
          Your exact address and its coordinates are stored privately from the moment you submit.
        </li>
        <li>
          Until the reveal time you choose, the public listing and the map show an approximate area
          only — a rounded location, not your house.
        </li>
        <li>
          You choose when the exact address becomes visible. The default is shortly before the sale
          starts, so your address is not advertised for days in advance.
        </li>
        <li>
          The moment your sale ends, the listing is marked expired, disappears from the site, is
          removed from our sitemap, and the exact address is removed from public output.
        </li>
      </ul>

      <h2>What you can list</h2>
      <ul>
        <li>
          Ordinary household goods: furniture, clothing, books, tools, toys, kitchen items and the
          like.
        </li>
        <li>
          Up to ten photos of your items. Photos of your house number, your neighbours, or other
          people&rsquo;s property do not belong here.
        </li>
      </ul>

      <h2>What you cannot list</h2>
      <ul>
        <li>Firearms, ammunition and weapons.</li>
        <li>Alcohol, tobacco, vapes, drugs and drug paraphernalia.</li>
        <li>Prescription medicines, medical devices and supplements.</li>
        <li>Live animals.</li>
        <li>Recalled items, counterfeit goods and stolen property.</li>
        <li>
          Items that are unsafe to resell, such as recalled cribs and car seats past their expiry.
        </li>
        <li>Commercial or retail inventory. This is for household sales, not a shopfront.</li>
        <li>Services, rentals, job adverts or anything that is not a physical item at the sale.</li>
      </ul>

      <h2>Moderation and expiry</h2>
      <p>
        Every listing is reviewed before it appears. We can decline or remove a listing that breaks
        these rules, and we keep a record of the decision. Expiry is automatic and is checked when
        the page is read as well as by a scheduled job, so a finished sale cannot linger because a
        job failed to run.
      </p>

      <h2>Staying safe</h2>
      <ul>
        <li>Do not leave the house unattended or unlocked during your sale.</li>
        <li>Keep cash on you rather than in a box on a table.</li>
        <li>Do not let buyers into your home. Bring items out to them.</li>
        <li>Have someone with you if you can, especially at the start and end of the day.</li>
        <li>
          Signage and permit rules are set by your city and vary a great deal. Check yours before
          you put signs out.
        </li>
      </ul>

      <h2>Reporting</h2>
      <p>
        If a listing breaks these rules, or advertises an address that is not the poster&rsquo;s,{" "}
        <Link href="/report" className="text-accent underline underline-offset-2">
          report it
        </Link>
        . If you believe a crime has been committed, contact your local police department.
      </p>
    </PolicyPage>
  );
}
