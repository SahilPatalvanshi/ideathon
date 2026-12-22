"use client";

import { Eye, Heart, ShieldCheck, TicketPercent, Users } from "lucide-react";
import { SavedIcon } from "@/components/saved-icon";
import { useState } from "react";
import {
  bucketTable,
  ChartCard,
  ColumnChart,
  dayLabels,
  DonutChart,
  EmptyChart,
  InsightStat,
  LineChart,
  RangePicker,
  RankList,
  ShareBar,
  ShareTiles,
  type LineSeries,
} from "@/components/charts/charts";
import { ErrorState } from "@/components/dashboard-bits";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { Breakdowns, Bucket, DayPoint, InsightTotals, PlatformInsights, ShopInsights } from "@/lib/types";
import { cn } from "@/lib/utils";

const VIEW_SERIES: LineSeries[] = [
  { key: "offer_views", label: "Offer views", color: "var(--viz-1)" },
  { key: "reel_views", label: "Reel views", color: "var(--viz-2)" },
];

function linePoints(daily: DayPoint[], keys: string[]) {
  return daily.map((d) => ({
    ...dayLabels(d.day),
    values: Object.fromEntries(keys.map((k) => [k, (d as unknown as Record<string, number>)[k] ?? 0])),
  }));
}

function dailyTable(daily: DayPoint[]) {
  return {
    columns: ["Day", "Offer views", "Reel views", "Likes", "Saves"],
    rows: daily.map((d) => [dayLabels(d.day).full, d.offer_views, d.reel_views, d.likes, d.saves]),
  };
}

function Totals({ totals, previous, days, peopleLabel }: { totals: InsightTotals; previous: InsightTotals; days: number; peopleLabel: string }) {
  const period = `${days} days`;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
      <InsightStat label={peopleLabel} value={totals.people} previous={previous.people} icon={Users} iconClass="bg-gradient-to-br from-[#9b6cf0] to-cover-via" periodLabel={period} />
      <InsightStat label="Offer views" value={totals.offer_views} previous={previous.offer_views} icon={TicketPercent} iconClass="bg-gradient-to-br from-spark-from to-spark-to" periodLabel={period} />
      <InsightStat label="Reel views" value={totals.reel_views} previous={previous.reel_views} icon={Eye} iconClass="bg-gradient-to-br from-[#6aa8ff] to-[#2f64c8]" periodLabel={period} />
      <InsightStat label="Likes" value={totals.likes} previous={previous.likes} icon={Heart} iconClass="bg-gradient-to-br from-[#f06aa0] to-[#b52a66]" periodLabel={period} />
      <InsightStat label="Saves" value={totals.saves} previous={previous.saves} icon={SavedIcon} iconClass="bg-gradient-to-br from-[#2cc4b5] to-[#0f7f78]" periodLabel={period} />
    </div>
  );
}

function BreakdownGrid({ data, areaTitle, areas, who }: { data: Breakdowns; areaTitle: string; areas: Bucket[]; who: string }) {
  if (!data.enough) {
    return (
      <Card className="flex-row items-center gap-4 p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-brand">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-semibold">Not enough people yet to show a breakdown</p>
          <p className="text-sm text-muted-foreground">
            Gender, age and area charts appear once 5 or more people engage, so nobody can be singled out.
          </p>
        </div>
      </Card>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Gender" description={`${who} by gender.`} table={bucketTable(data.gender, "Gender")}>
        <DonutChart data={data.gender} />
      </ChartCard>
      <ChartCard title="Age group" description={`${who} by age, from their date of birth.`} table={bucketTable(data.age, "Age group")}>
        <ColumnChart data={data.age} />
      </ChartCard>
      <ChartCard title={areaTitle} description={`Where ${who.toLowerCase()} live.`} table={bucketTable(areas, areaTitle)}>
        <RankList data={areas} />
      </ChartCard>
      <ChartCard title="Interests" description="What they told us they like. One person can pick up to 5." table={bucketTable(data.interests, "Interest")}>
        {data.interests.length ? <ShareTiles data={data.interests} unit="picks" /> : <EmptyChart message="Nobody has picked interests yet." />}
      </ChartCard>
      <ChartCard title="Preferred language" description="Useful when you write offer text." table={bucketTable(data.language, "Language")} className="lg:col-span-2">
        <ShareBar data={data.language} />
      </ChartCard>
    </div>
  );
}

function SectionHead({ title, description, days, setDays }: { title: string; description: string; days: number; setDays: (d: number) => void }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-heading text-xl font-bold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <RangePicker value={days} onChange={setDays} />
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

/** The shopkeeper's audience: who engaged with their shop, offers and reels (spec 010 US2). */
export function ShopAudienceInsights() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useApi<ShopInsights>(`/shopkeeper/insights?days=${days}`);

  return (
    <section aria-labelledby="audience-title" className="grid gap-5">
      <SectionHead
        title="Audience"
        description="Who opened your offers, watched your reels, liked and saved, and how that changes day by day."
        days={days}
        setDays={setDays}
      />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock />
      ) : (
        <div className={cn("grid gap-5 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          <Totals totals={data.totals} previous={data.previous} days={data.days} peopleLabel="People reached" />
          <ChartCard title="Views per day" description="Each time a customer opened an offer or watched a reel." table={dailyTable(data.daily)}>
            {data.totals.offer_views + data.totals.reel_views ? (
              <LineChart points={linePoints(data.daily, ["offer_views", "reel_views"])} series={VIEW_SERIES} />
            ) : (
              <EmptyChart />
            )}
          </ChartCard>
          <BreakdownGrid data={data.audience} areaTitle="Top areas" areas={data.audience.area} who="People reached" />
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Top offers" description="Most opened in this period." table={bucketTable(top(data.top_offers), "Offer")}>
              {data.top_offers.length ? <RankList data={top(data.top_offers)} unit="views" /> : <EmptyChart message="No offer views in this period." />}
            </ChartCard>
            <ChartCard title="Top reels" description="Most watched in this period." table={bucketTable(top(data.top_reels), "Reel")}>
              {data.top_reels.length ? <RankList data={top(data.top_reels)} unit="views" /> : <EmptyChart message="No reel views in this period." />}
            </ChartCard>
          </div>
        </div>
      )}
    </section>
  );
}

const top = (items: { id: number; title: string; views: number }[]): Bucket[] =>
  items.map((i) => ({ key: String(i.id), label: i.title, count: i.views }));

const SIGNUP_SERIES: LineSeries[] = [
  { key: "customers", label: "Customers", color: "var(--viz-1)" },
  { key: "shopkeepers", label: "Shopkeepers", color: "var(--viz-2)" },
];

/** Platform-wide activity and customer mix for admins (spec 010 US3). */
export function PlatformAudienceInsights() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useApi<PlatformInsights>(`/admin/insights?days=${days}`);

  return (
    <section aria-labelledby="platform-title" className="grid gap-5">
      <SectionHead
        title="Platform activity"
        description="Signups, views, likes and saves across every shop, and who AasPass customers are."
        days={days}
        setDays={setDays}
      />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock />
      ) : (
        <div className={cn("grid gap-5 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          <Totals totals={data.totals} previous={data.previous} days={data.days} peopleLabel="Active customers" />
          <div className="grid gap-4 xl:grid-cols-2">
            <ChartCard title="Views per day" description="Offer opens and reel views on every shop." table={dailyTable(data.daily)}>
              <LineChart points={linePoints(data.daily, ["offer_views", "reel_views"])} series={VIEW_SERIES} />
            </ChartCard>
            <ChartCard
              title="New signups per day"
              description="Customers and shopkeepers who joined."
              table={{
                columns: ["Day", "Customers", "Shopkeepers"],
                rows: data.signups.map((s) => [dayLabels(s.day).full, s.customers, s.shopkeepers]),
              }}
            >
              {data.signups.some((s) => s.customers + s.shopkeepers) ? (
                <LineChart
                  points={data.signups.map((s) => ({ ...dayLabels(s.day), values: { customers: s.customers, shopkeepers: s.shopkeepers } }))}
                  series={SIGNUP_SERIES}
                />
              ) : (
                <EmptyChart message="Nobody signed up in this period." />
              )}
            </ChartCard>
          </div>
          <div>
            <h3 className="font-heading text-lg font-bold">All {data.customers.toLocaleString("en-IN")} customers</h3>
            <p className="text-sm text-muted-foreground">From the details customers chose to add to their profile.</p>
          </div>
          <BreakdownGrid data={data.breakdowns} areaTitle="Cities" areas={data.cities} who="Customers" />
        </div>
      )}
    </section>
  );
}
