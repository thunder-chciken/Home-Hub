import { BarChart3, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getAdvertiserReport, type AdvertiserReportRow } from "@/lib/ad-events/report";
import { requireRole } from "@/lib/auth/session";
import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";
import {
  AD_EVENTS,
  monthInTimeZone,
  resolveReportMonth,
  shiftMonth,
} from "@/lib/validation/ad-event";

export const dynamic = "force-dynamic";

const COLUMN_LABELS = {
  view: "Views",
  profile: "Profile",
  call: "Calls",
  text: "Texts",
  website: "Website",
  reviews: "Reviews",
} as const;

const numberFormat = new Intl.NumberFormat("en-US");

/** "story-remodeling" → "Story Remodeling". The slug is shown underneath. */
function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(" ");
}

function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, monthNumber! - 1, 1)));
}

export default async function AdminAdvertisersPage(
  props: PageProps<"/dashboard/admin/advertisers">,
) {
  await requireRole(["admin"], "/dashboard/admin/advertisers");

  const params = await props.searchParams;
  const timeZone = siteConfig.coverage.timeZone;
  const month = resolveReportMonth(params.month, new Date(), timeZone);
  const currentMonth = monthInTimeZone(new Date(), timeZone);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  const report = await getAdvertiserReport(month);

  return (
    <DashboardPage
      title="Advertiser report"
      description="Views and button taps for each sponsored business, by town, for one calendar month (Central time). Contacts are calls, texts and website taps added together."
    >
      <nav aria-label="Choose a month" className="flex flex-wrap items-center gap-3">
        <Link
          href={`/dashboard/admin/advertisers?month=${previous}`}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          <ChevronLeft aria-hidden="true" />
          {monthLabel(previous)}
        </Link>

        <h2 className="text-lg">{monthLabel(month)}</h2>

        {month < currentMonth ? (
          <Link
            href={`/dashboard/admin/advertisers?month=${next}`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            {monthLabel(next)}
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : null}

        <form method="get" action="/dashboard/admin/advertisers" className="ml-auto flex gap-2">
          <label htmlFor="report-month" className="sr-only">
            Month
          </label>
          <input
            id="report-month"
            name="month"
            type="month"
            defaultValue={month}
            max={currentMonth}
            className="border-line-strong bg-surface text-ink rounded-control min-h-9 border px-3 text-sm"
          />
          <button
            type="submit"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            Show
          </button>
        </form>
      </nav>

      <div className="mt-6">
        {report.status === "not_configured" ? (
          <EmptyState icon={TriangleAlert} title="Database not configured">
            Set SUPABASE_SERVICE_ROLE_KEY to read advertiser events. Until then the tracking
            endpoint accepts beacons and drops them.
          </EmptyState>
        ) : report.status === "error" ? (
          <EmptyState icon={TriangleAlert} title="The report could not be loaded">
            The query failed and the error was logged on the server. If this is a new database,
            check that migration 0015 has been applied.
          </EmptyState>
        ) : report.rows.length === 0 ? (
          <EmptyState icon={BarChart3} title={`Nothing recorded for ${monthLabel(month)}`}>
            Rows appear here once a sponsored listing has been seen or tapped this month.
          </EmptyState>
        ) : (
          <ReportTable rows={report.rows} caption={`Advertiser activity, ${monthLabel(month)}`} />
        )}
      </div>
    </DashboardPage>
  );
}

function ReportTable({ rows, caption }: { rows: AdvertiserReportRow[]; caption: string }) {
  const totals = Object.fromEntries(
    AD_EVENTS.map((event) => [event, rows.reduce((sum, row) => sum + row.counts[event], 0)]),
  ) as Record<(typeof AD_EVENTS)[number], number>;
  const totalContacts = rows.reduce((sum, row) => sum + row.contacts, 0);

  const cell = "px-4 py-3 text-right tabular-nums";
  const head = "px-4 py-3 text-right font-semibold";

  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface-sunken text-ink-strong border-line border-b">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-semibold">
              Business
            </th>
            <th scope="col" className="px-4 py-3 text-left font-semibold">
              Town
            </th>
            {AD_EVENTS.map((event) => (
              <th key={event} scope="col" className={head}>
                {COLUMN_LABELS[event]}
              </th>
            ))}
            <th scope="col" className={cn(head, "border-line border-l")}>
              Contacts
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={`${row.business}/${row.town}`}
              className="border-line border-b last:border-b-0"
            >
              <th scope="row" className="px-4 py-3 text-left font-normal">
                <span className="text-ink-strong block font-semibold">
                  {titleFromSlug(row.business)}
                </span>
                <span className="text-ink-muted block text-xs">{row.business}</span>
              </th>
              <td className="text-ink px-4 py-3">{titleFromSlug(row.town)}</td>
              {AD_EVENTS.map((event) => (
                <td key={event} className={cn(cell, "text-ink")}>
                  {numberFormat.format(row.counts[event])}
                </td>
              ))}
              <td className={cn(cell, "text-ink-strong border-line border-l font-semibold")}>
                {numberFormat.format(row.contacts)}
              </td>
            </tr>
          ))}
        </tbody>
        {rows.length > 1 ? (
          <tfoot className="bg-surface-sunken text-ink-strong border-line border-t font-semibold">
            <tr>
              <th scope="row" colSpan={2} className="px-4 py-3 text-left">
                All sponsors
              </th>
              {AD_EVENTS.map((event) => (
                <td key={event} className={cell}>
                  {numberFormat.format(totals[event])}
                </td>
              ))}
              <td className={cn(cell, "border-line border-l")}>
                {numberFormat.format(totalContacts)}
              </td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </Card>
  );
}
