import { CircleCheck, EyeOff, Flag, RotateCcw } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { confirmAction, ReelStatusBadge } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Chip, EmptyState, ErrorState, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { post } from "@/lib/api";
import { REPORT_REASONS } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { asApiError } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { ReportedReel } from "@/lib/types";

const STATES = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
] as const;

export default function AdminReports() {
  const { colors } = useTheme();
  const toast = useToast();
  const [state, setState] = useState<(typeof STATES)[number]["value"]>("open");
  const { data, error, loading, reload } = useApi<ReportedReel[]>(`/admin/reports?status=${state}`);
  const [busy, setBusy] = useState<number | null>(null);

  async function act(reelId: number, action: "hide" | "restore" | "dismiss") {
    if (action === "hide" && !(await confirmAction("Hide this reel?", "Customers won't see it. You can restore it later.", "Hide"))) return;
    setBusy(reelId);
    try {
      await post(`/admin/reels/${reelId}/${action}`);
      toast.success(action === "hide" ? "Reel hidden" : action === "restore" ? "Reel restored" : "Reports dismissed");
      reload();
    } catch (err) {
      toast.error(asApiError(err).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
      <PageHeader eyebrow="Admin" title="Reported reels" description="Check what customers flagged, then hide the reel or dismiss the reports." />
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {STATES.map((s) => (
          <Chip key={s.value} label={s.label} on={state === s.value} onPress={() => setState(s.value)} />
        ))}
      </View>
      {error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <Skeleton height={300} />
      ) : data.length === 0 ? (
        <EmptyState icon={Flag} title="Nothing to review" description="No reels have been reported here." />
      ) : (
        <View style={{ gap: 14 }}>
          {data.map(({ reel, open_count, total_count, reports }) => (
            <Card key={reel.id} style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <RemoteImage url={reel.thumbnail_url} style={{ width: 64, height: 96, borderRadius: 10 }} fallback={<View style={{ width: 64, height: 96, borderRadius: 10, backgroundColor: colors.muted }} />} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt weight="700" numberOfLines={1}>{reel.shop_name ?? "Shop"}</Txt>
                  <Txt size={13} muted numberOfLines={2}>{reel.caption || "No caption"}</Txt>
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <ReelStatusBadge status={reel.status} />
                    <Badge label={`${open_count} open / ${total_count}`} color={colors.destructive} background={colors.destructiveSoft} />
                  </View>
                </View>
              </View>
              {reports.slice(0, 3).map((r) => (
                <View key={r.id} style={{ gap: 2 }}>
                  <Txt size={13} weight="600">
                    {REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? r.reason} · {r.reporter_name}
                  </Txt>
                  {r.note ? <Txt size={13} muted>“{r.note}”</Txt> : null}
                  <Txt size={12} muted>{timeAgo(r.created_at)} · {r.status}</Txt>
                </View>
              ))}
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {reel.status === "hidden" ? (
                  <Button title="Restore" icon={RotateCcw} variant="outline" size="sm" loading={busy === reel.id} onPress={() => void act(reel.id, "restore")} />
                ) : (
                  <Button title="Hide reel" icon={EyeOff} variant="destructive" size="sm" loading={busy === reel.id} onPress={() => void act(reel.id, "hide")} />
                )}
                {open_count > 0 ? (
                  <Button title="Dismiss reports" icon={CircleCheck} variant="outline" size="sm" disabled={busy === reel.id} onPress={() => void act(reel.id, "dismiss")} />
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
