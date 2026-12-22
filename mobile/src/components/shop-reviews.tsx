import { Pencil, Star, Trash2 } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useApi } from "@/hooks/use-api";
import { api, ApiError, del } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { ShopReview, ShopReviews as Reviews } from "@/lib/types";
import { Rating, STAR_COLOR, Stars } from "./rating";
import { useToast } from "./toast";
import { Button, Card, EmptyState, ErrorState, Field, FieldError, SectionTitle, Skeleton, Txt } from "./ui";

const WORDS = ["", "Bad", "Not good", "Okay", "Good", "Excellent"];

function ReviewForm({ url, mine, onSaved, onCancel }: { url: string; mine: ShopReview | null; onSaved: (r: Reviews) => void; onCancel?: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!stars) return setError("Pick 1 to 5 stars first");
    setSending(true);
    setError(null);
    try {
      onSaved(await api<Reviews>(`${url}/mine`, { method: "PUT", body: JSON.stringify({ stars, body: body.trim() || null }) }));
      toast.success(mine ? "Review updated" : "Thanks for your review!");
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.body ?? err.message) : "Couldn't post your review. Try again.");
      setSending(false);
    }
  }

  return (
    <Card style={{ gap: 12 }}>
      <Txt weight="600">{mine ? "Edit your review" : "Rate this shop"}</Txt>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => setStars(n)}
            accessibilityRole="radio"
            accessibilityState={{ checked: stars === n }}
            accessibilityLabel={`${n} ${n === 1 ? "star" : "stars"}, ${WORDS[n]}`}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Star size={30} color={n <= stars ? STAR_COLOR : colors.mutedForeground} fill={n <= stars ? STAR_COLOR : "transparent"} />
          </Pressable>
        ))}
        <Txt size={14} weight="600" style={{ marginLeft: 8 }}>
          {WORDS[stars]}
        </Txt>
      </View>
      <Field
        label="Your message"
        optional
        value={body}
        onChangeText={setBody}
        maxLength={500}
        multiline
        placeholder="How was it?"
        hint="Your name is shown with your review."
        style={{ minHeight: 90, paddingTop: 12, textAlignVertical: "top" }}
      />
      {error ? <FieldError message={error} /> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button title={mine ? "Save changes" : "Post review"} onPress={() => void submit()} disabled={sending} />
        {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} disabled={sending} /> : null}
      </View>
    </Card>
  );
}

function ReviewCard({ review, children }: { review: ShopReview; children?: ReactNode }) {
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 8 }}>
        <Txt weight="600">{review.is_mine ? "Your review" : review.author_name}</Txt>
        <Stars value={review.stars} />
        <Txt size={12} muted>
          {timeAgo(review.updated_at)}
        </Txt>
      </View>
      {review.body ? <Txt size={14}>{review.body}</Txt> : null}
      {children}
    </Card>
  );
}

/** The average and how the stars are spread. */
function Summary({ data }: { data: Reviews }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: 8 }}>
      <Rating value={data.average} count={data.count} size={18} />
      {data.count > 0
        ? [5, 4, 3, 2, 1].map((n) => {
            const people = data.breakdown[n] ?? 0;
            return (
              <View key={n} accessible accessibilityLabel={`${n} star: ${people}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Txt size={12} muted style={{ width: 40 }}>
                  {n} star
                </Txt>
                <View style={{ flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.muted }}>
                  <View style={{ width: `${(people / data.count) * 100}%`, height: 8, borderRadius: 4, backgroundColor: STAR_COLOR }} />
                </View>
                <Txt size={12} muted style={{ width: 24, textAlign: "right" }}>
                  {people}
                </Txt>
              </View>
            );
          })
        : null}
    </Card>
  );
}

/** Ratings of a shop: the average, the customer's own review and everyone else's. */
export function ShopReviews({ shopId, onChange }: { shopId: number; onChange: (rating: number | null, count: number) => void }) {
  const toast = useToast();
  const url = `/customer/shops/${shopId}/reviews`;
  const { data, setData, error, reload } = useApi<Reviews>(url);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);

  function apply(next: Reviews) {
    setData(next);
    setEditing(false);
    setConfirming(false);
    onChange(next.average, next.count);
  }

  async function remove() {
    setRemoving(true);
    try {
      apply(await del<Reviews>(`${url}/mine`));
      toast.success("Review deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete your review");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <View>
      <SectionTitle title="Ratings and reviews" />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <Skeleton height={220} />
      ) : (
        <View style={{ gap: 12 }}>
          <Summary data={data} />

          {data.mine && !editing ? (
            <ReviewCard review={data.mine}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                {confirming ? (
                  <>
                    <Button title="Yes, delete" icon={Trash2} variant="outline" size="sm" disabled={removing} onPress={() => void remove()} />
                    <Button title="Keep it" variant="ghost" size="sm" disabled={removing} onPress={() => setConfirming(false)} />
                  </>
                ) : (
                  <>
                    <Button title="Edit" icon={Pencil} variant="ghost" size="sm" onPress={() => setEditing(true)} />
                    <Button title="Delete" icon={Trash2} variant="ghost" size="sm" onPress={() => setConfirming(true)} />
                  </>
                )}
              </View>
            </ReviewCard>
          ) : (
            <ReviewForm url={url} mine={data.mine} onSaved={apply} onCancel={data.mine ? () => setEditing(false) : undefined} />
          )}

          {data.items
            .filter((r) => !r.is_mine)
            .map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
        </View>
      )}
    </View>
  );
}

/** What customers said about the merchant's own shop (spec 015): read-only. The screen loads the data. */
export function MyShopReviews({ data, error, reload }: { data: Reviews | null; error: ApiError | null; reload: () => void }) {
  return (
    <View>
      <SectionTitle title="Ratings and reviews" />
      {error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <Skeleton height={220} />
      ) : data.count === 0 ? (
        <EmptyState icon={Star} title="No ratings yet" description="When customers rate your shop, their stars and messages show here." />
      ) : (
        <View style={{ gap: 12 }}>
          <Summary data={data} />
          {data.items.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
          {data.count > data.items.length ? (
            <Txt size={12} muted>
              Showing the {data.items.length} newest of {data.count} reviews.
            </Txt>
          ) : null}
        </View>
      )}
    </View>
  );
}
