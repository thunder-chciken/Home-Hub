import { Lock, Store } from "lucide-react";
import Link from "next/link";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { GarageSaleStatusBadge } from "@/components/dashboards/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import { cancelGarageSale, updateRevealTime } from "@/lib/garage-sales/actions";
import { listOwnGarageSales, type OwnedGarageSale } from "@/lib/garage-sales/queries";
import { REVEAL_OPTIONS, revealOptionFor } from "@/lib/validation/garage-sale";
import { cn, formatInMarketTimezone } from "@/lib/utils";

export default async function HomeownerGarageSalesPage() {
  await requireRole(["homeowner", "admin"], "/dashboard/homeowner/garage-sales");
  const sales = await listOwnGarageSales();

  return (
    <DashboardPage
      title="My garage sales"
      description="Your listings, and when each address becomes visible. You can change that at any time, or take a listing down entirely."
      actions={
        <Link href="/garage-sales/post" className={cn(buttonVariants())}>
          Post a sale
        </Link>
      }
    >
      {sales.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No listings yet"
          action={
            <Link href="/garage-sales/post" className={cn(buttonVariants())}>
              Post a sale
            </Link>
          }
        >
          Sales you post appear here with their review status, and you can change when the exact
          address becomes public without waiting for us.
        </EmptyState>
      ) : (
        <ul className="space-y-5">
          {sales.map((sale) => (
            <li key={sale.id}>
              <SaleCard sale={sale} />
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}

function SaleCard({ sale }: { sale: OwnedGarageSale }) {
  const isOver = ["expired", "canceled", "rejected"].includes(sale.status);
  const revealed = new Date(sale.addressRevealAt) <= new Date();
  // Preselected to what the poster actually chose, read back from the stored
  // time. A control that always showed the default would be stating something
  // false about their own privacy setting.
  const currentReveal = revealOptionFor(sale.startAt, sale.addressRevealAt);

  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg">
              {sale.status === "published" ? (
                <Link
                  href={`/garage-sales/${sale.slug}`}
                  className="hover:text-accent underline-offset-4 hover:underline"
                >
                  {sale.title}
                </Link>
              ) : (
                sale.title
              )}
            </h2>
            <p className="text-ink-muted mt-1 text-sm">
              {sale.marketName} · {sale.zipCode} ·{" "}
              <time dateTime={sale.startAt}>
                {formatInMarketTimezone(sale.startAt, { dateStyle: "medium", timeStyle: "short" })}
              </time>{" "}
              to{" "}
              <time dateTime={sale.endAt}>
                {formatInMarketTimezone(sale.endAt, { timeStyle: "short" })}
              </time>
            </p>
          </div>
          <GarageSaleStatusBadge status={sale.status} />
        </div>

        {sale.status === "draft" ? (
          <p className="border-highlight/40 bg-highlight-soft text-highlight-ink rounded-control mt-4 border p-3 text-sm leading-relaxed">
            This listing is waiting on the confirmation link we emailed you. Until you click it,
            nothing about the sale is public and it is not in our review queue.
          </p>
        ) : null}

        {sale.status === "rejected" && sale.rejectionReason ? (
          <p className="border-danger/30 bg-danger-tint text-ink rounded-control mt-4 border p-3 text-sm leading-relaxed">
            <strong className="font-semibold">Why:</strong> {sale.rejectionReason}
          </p>
        ) : null}

        {!isOver ? (
          <div className="border-line bg-surface-sunken rounded-card mt-4 border p-4">
            <h3 className="text-ink-strong flex items-center gap-1.5 text-sm font-semibold">
              <Lock aria-hidden="true" className="size-4" />
              Your address
            </h3>
            <p className="text-ink-muted mt-2 text-sm leading-relaxed">
              {revealed ? (
                <>
                  <strong className="text-ink">{sale.addressLine1}</strong> has been visible since{" "}
                  <time dateTime={sale.addressRevealAt}>
                    {formatInMarketTimezone(sale.addressRevealAt, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                  . Moving the time later will not un-publish what people have already seen — take
                  the listing down instead if that is what you need.
                </>
              ) : (
                <>
                  Visible from{" "}
                  <strong className="text-ink">
                    <time dateTime={sale.addressRevealAt}>
                      {formatInMarketTimezone(sale.addressRevealAt, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </strong>
                  . Until then the map shows a point rounded to about a kilometre, never your house.
                </>
              )}
            </p>

            <ActionForm
              action={updateRevealTime}
              label="Change the time"
              pendingLabel="Saving…"
              variant="secondary"
              className="mt-3"
            >
              <input type="hidden" name="saleId" value={sale.id} />
              <label
                htmlFor={`reveal-${sale.id}`}
                className="text-ink-strong block text-sm font-medium"
              >
                Show my exact address
              </label>
              <select
                id={`reveal-${sale.id}`}
                name="revealOption"
                defaultValue={currentReveal}
                className="border-line-strong bg-surface text-ink rounded-control mt-1.5 mb-2 min-h-11 w-full max-w-sm border px-3 py-2 text-sm"
              >
                {REVEAL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </ActionForm>
          </div>
        ) : null}

        {!isOver ? (
          <div className="border-line mt-5 border-t pt-5">
            <ActionForm
              action={cancelGarageSale}
              label="Take this listing down"
              pendingLabel="Taking it down…"
              variant="secondary"
            >
              <input type="hidden" name="saleId" value={sale.id} />
            </ActionForm>
            <p className="text-ink-muted mt-2 text-sm">
              Removes it everywhere and deletes the address you gave us. This cannot be undone.
            </p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
