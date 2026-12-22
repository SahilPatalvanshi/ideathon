export type Role = "admin" | "merchant" | "customer";

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  area: string | null;
  city: string | null;
  /** Optional profile details (spec 010). */
  gender: Gender | null;
  date_of_birth: string | null;
  interests: string[];
  preferred_language: Language | null;
  bio: string | null;
  photo_url: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export type Gender = "female" | "male" | "non_binary" | "prefer_not";
export type Language = "en" | "hi" | "gu";

// ---------- Audience insights (spec 010) ----------

export interface Bucket {
  key: string;
  label: string;
  count: number;
}

export interface DayPoint {
  day: string;
  offer_views: number;
  reel_views: number;
  likes: number;
  saves: number;
}

export interface InsightTotals {
  people: number;
  offer_views: number;
  reel_views: number;
  likes: number;
  saves: number;
}

export interface Breakdowns {
  enough: boolean;
  gender: Bucket[];
  age: Bucket[];
  area: Bucket[];
  interests: Bucket[];
  language: Bucket[];
}

export interface TopItem {
  id: number;
  title: string;
  views: number;
}

export interface ShopInsights {
  days: number;
  start: string;
  end: string;
  totals: InsightTotals;
  previous: InsightTotals;
  daily: DayPoint[];
  audience: Breakdowns;
  top_offers: TopItem[];
  top_reels: TopItem[];
}

export interface PlatformInsights {
  days: number;
  start: string;
  end: string;
  totals: InsightTotals;
  previous: InsightTotals;
  daily: DayPoint[];
  signups: { day: string; customers: number; merchants: number }[];
  customers: number;
  breakdowns: Breakdowns;
  cities: Bucket[];
}

export type CategoryKind = "product" | "service";

export interface OfferIdea {
  title: string;
  offer_type: OfferTypeKey;
  details: OfferDetails;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
  kind: CategoryKind;
  /** Only filled by GET /categories (spec 005). */
  tagline?: string | null;
  examples?: string[];
  offer_ideas?: OfferIdea[];
  row_suggestions?: string[];
}

export interface CategoryWithCount extends Category {
  shop_count: number;
}

export interface Shop {
  id: number;
  name: string;
  description: string | null;
  opening_hours: string | null;
  address: string;
  area: string | null;
  phone: string | null;
  instagram_handle: string | null;
  google_maps_url: string | null;
  category: Category | null;
  logo_url?: string | null;
  cover_url?: string | null;
}

export const OFFER_TYPE_KEYS = [
  "percentage",
  "flat",
  "buy_x_get_y",
  "combo",
  "special_price",
  "free_gift",
  "free_delivery",
  "up_to",
  "festival",
  "quantity",
  "group",
  "food_experience",
  "voucher",
  "social",
  "lucky_draw",
  "custom",
] as const;

export type OfferTypeKey = (typeof OFFER_TYPE_KEYS)[number];

export type OfferStatus = "scheduled" | "live" | "ended";

export type OfferDetails = Record<string, string | number | boolean>;

export interface Offer {
  id: number;
  shop_id: number;
  shop_name: string | null;
  shop_area: string | null;
  offer_type: OfferTypeKey;
  type_name: string;
  type_icon: string;
  title: string;
  /** Short badge built by the server, e.g. "3 FOR ₹999". */
  headline: string;
  summary: string;
  description: string | null;
  terms: string | null;
  details: OfferDetails;
  badge_text: string | null;
  image_url?: string | null;
  /** Whole-number discount derived from the offer details; null when the type has no percentage. */
  discount_percent?: number | null;
  start_date: string;
  end_date: string;
  status: OfferStatus;
  is_active: boolean;
  /** Only for merchants (own offers) and admins. */
  views?: number | null;
  viewers?: number | null;
  /** Only for customers browsing offers; missing means no Save button. */
  is_saved?: boolean | null;
  /** Only in search results, when the location is known (spec 013). */
  distance_m?: number | null;
}

export interface OfferDetail extends Offer {
  shop: {
    name: string;
    area: string | null;
    address: string;
    phone: string | null;
    opening_hours: string | null;
    instagram_handle: string | null;
    google_maps_url: string | null;
  };
}

/** What a merchant may see about a viewer (no email or phone). */
export interface ShopViewer {
  full_name: string;
  area: string | null;
  views: number;
  last_viewed: string;
}

export interface AdminViewer {
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  area: string | null;
  is_active: boolean;
  views: number;
  first_viewed: string;
  last_viewed: string;
}

export interface AreaCount {
  area: string;
  views: number;
  viewers: number;
}

export interface ViewerPage<V> {
  views: number;
  viewers: number;
  items: V[];
  by_area?: AreaCount[];
}

/** Who viewed a shop's offers: names and areas only. */
export interface ShopAudience {
  views: number;
  viewers: number;
  by_area: AreaCount[];
  recent: {
    full_name: string;
    area: string | null;
    offer_id: number;
    offer_title: string;
    offer_headline: string;
    views: number;
    last_viewed: string;
  }[];
}

export interface AdminViewerPage extends ViewerPage<AdminViewer> {
  offer: Offer;
}

export interface AdminOfferPage {
  items: Offer[];
  total: number;
  page: number;
  page_size: number;
  totals: { views: number; viewers: number; offers_viewed: number };
}

export type OfferFieldKind = "text" | "textarea" | "int" | "money" | "percent" | "date" | "choice" | "bool";

export interface OfferField {
  name: string;
  label: string;
  kind: OfferFieldKind;
  required: boolean;
  help: string | null;
  placeholder: string | null;
  min: number | null;
  max: number | null;
  options: { value: string; label: string }[];
  show_when: { field: string; equals: string } | null;
}

export interface OfferType {
  key: OfferTypeKey;
  name: string;
  example: string;
  icon: string;
  fields: OfferField[];
}

export interface OfferInput {
  offer_type: OfferTypeKey;
  title: string;
  description: string;
  terms: string;
  details: OfferDetails;
  badge_text: string;
  image_url: string;
  start_date: string;
  end_date: string;
}

export interface OfferPreview {
  headline: string;
  summary: string;
  title: string;
}

export interface CustomerOfferPage {
  items: Offer[];
  counts: Record<OfferTypeKey, number>;
  total: number;
}

// ---------- Reels (spec 006) ----------

export type ReelStatus = "processing" | "live" | "failed" | "hidden";

export interface ReelShop {
  id: number;
  name: string;
  area: string | null;
  logo_url: string | null;
  category_name: string | null;
  category_slug: string | null;
}

export interface ReelProduct {
  id: number;
  name: string;
  price_type: "fixed" | "from" | "on_request";
  price: number | null;
  image_url: string | null;
}

export interface Reel {
  id: number;
  status: ReelStatus;
  caption: string | null;
  error: string | null;
  /** Streamed by our own backend; null while processing or after a failure. */
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  created_at: string;
  shop_id: number;
  shop_name: string | null;
  shop: ReelShop | null;
  distance_m: number | null;
  offer: Offer | null;
  products: ReelProduct[];
  views: number;
  likes: number;
  saves: number;
  comments: number;
  shares: number;
  liked: boolean;
  saved: boolean;
  reported: boolean;
  open_reports: number;
}

export interface ReelPage {
  items: Reel[];
  next_offset: number | null;
  located: boolean;
}

export interface ReelOptions {
  offers: Offer[];
  products: { id: number; name: string; price_type: ReelProduct["price_type"]; price: number | null }[];
}

export interface ReelComment {
  id: number;
  body: string;
  created_at: string;
  author_name: string;
  is_shop: boolean;
  is_mine: boolean;
  replies: ReelComment[];
}

export type ReportReason = "spam" | "wrong_offer" | "inappropriate" | "fake_shop" | "other";

export interface ReelReportItem {
  id: number;
  reason: ReportReason;
  note: string | null;
  status: "open" | "dismissed" | "resolved";
  reporter_name: string;
  reporter_email: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
}

export interface ReportedReel {
  reel: Reel;
  open_count: number;
  total_count: number;
  last_reported_at: string;
  reports: ReelReportItem[];
}

export interface AdminStats {
  users_by_role: Record<Role, number>;
  active_users: number;
  inactive_users: number;
  shops: number;
  reels: number;
  active_offers: number;
  expired_offers: number;
  signups_last_7_days: number;
  offer_views: number;
  offer_viewers: number;
  recent_users: User[];
}

export interface UserPage {
  items: User[];
  total: number;
  page: number;
  page_size: number;
}

export interface MerchantDashboard {
  shop: Shop | null;
  /** Null until someone rates the shop. */
  rating: number | null;
  rating_count: number;
  totals: Record<
    | "reels"
    | "views"
    | "likes"
    | "reel_saves"
    | "reel_comments"
    | "reel_shares"
    | "shop_saves"
    | "active_offers"
    | "expired_offers"
    | "offer_views"
    | "offer_viewers",
    number
  >;
  reels: Reel[];
  offers: Offer[];
}

export interface CustomerDashboard {
  categories: CategoryWithCount[];
  featured_offers: Offer[];
  recent_reels: Reel[];
  saved_counts: Record<"shops" | "reels" | "offers", number>;
}

// ---------- Nearby shops and shop profile (spec 004) ----------

export interface BestOffer {
  id: number;
  title: string;
  headline: string;
  discount_percent: number | null;
  end_date: string;
}

export interface ItemPhoto {
  id: number;
  name: string;
  image_url: string;
}

export interface NearbyShop {
  id: number;
  name: string;
  category: Category | null;
  address: string;
  area: string | null;
  latitude: number;
  longitude: number;
  /** Great-circle distance in metres; null when the customer's location is unknown. */
  distance_m: number | null;
  logo_url: string | null;
  active_offer_count: number;
  max_discount: number | null;
  best_offer: BestOffer | null;
  /** Visible products or services. */
  item_count: number;
  /** Lowest price, ready to show ("From ₹199"); null when no item has a price. */
  price_from: string | null;
  /** Up to three product photos. */
  item_photos: ItemPhoto[];
  /** Average stars from customers, one decimal; null until someone rates the shop. */
  rating: number | null;
  rating_count: number;
}

export interface MapBounds {
  min_lat: number;
  max_lat: number;
  min_lng: number;
  max_lng: number;
}

export interface NearbyShopPage {
  located: boolean;
  radius: number | null;
  total: number;
  items: NearbyShop[];
  /** "In the city" mode (spec 011). */
  city: string | null;
  bounds: MapBounds | null;
}

// ---------- Saved (spec 011) ----------

export interface SavedShopRef {
  id: number;
  name: string;
  area: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  directions_url: string | null;
}

export interface SavedShop extends SavedShopRef {
  category: Category | null;
  logo_url: string | null;
  live_offers: number;
}

export interface SavedItem {
  id: number;
  name: string;
  price_label: string;
  description: string | null;
  image_url: string | null;
  kind: CategoryKind;
  shop: SavedShopRef;
}

export interface SavedLists {
  shops: SavedShop[];
  items: SavedItem[];
  reels: Reel[];
  offers: Offer[];
}

export interface ShopProfile extends Shop {
  latitude: number | null;
  longitude: number | null;
  distance_m: number | null;
  active_offer_count: number;
  reel_count: number;
  is_saved: boolean;
  /** The shop's Google Maps link, or a free directions link built from its coordinates. */
  directions_url: string | null;
  /** Visible products or services (spec 005). */
  item_count: number;
  /** Average stars from customers, one decimal; null until someone rates the shop. */
  rating: number | null;
  rating_count: number;
}

export interface ShopReview {
  id: number;
  stars: number;
  body: string | null;
  author_name: string;
  is_mine: boolean;
  updated_at: string;
}

export interface ShopReviews {
  average: number | null;
  count: number;
  /** Stars (1 to 5) to how many people gave them. */
  breakdown: Record<number, number>;
  mine: ShopReview | null;
  /** Newest first, at most 50. */
  items: ShopReview[];
}

// ---------- Merchant's own shop and catalog (spec 005) ----------

export interface MyShop extends Shop {
  latitude: number | null;
  longitude: number | null;
  item_count: number;
}

export interface ShopInput {
  name: string;
  category_id: number;
  area: string;
  address: string;
  latitude: number;
  longitude: number;
  opening_hours: string | null;
  phone: string | null;
  description: string | null;
  instagram_handle: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
}

export type PriceType = "fixed" | "from" | "on_request";

export interface DetailRow {
  title: string;
  details: string;
}

export interface CatalogItem {
  id: number;
  name: string;
  price_type: PriceType;
  price: number | null;
  price_label: string;
  /** The usual price (MRP) shown struck out when the shop sells for less, e.g. "₹200" and 25 (% off). */
  mrp: number | null;
  mrp_label: string | null;
  discount_percent: number | null;
  description: string | null;
  image_url: string | null;
  /** Every photo in order; the first is the cover (image_url). */
  image_urls: string[];
  /** Uploaded videos, shown after the photos. */
  video_urls: string[];
  details: DetailRow[];
  is_visible: boolean;
  position: number;
  tags: TagSet;
  created_at: string;
  updated_at: string;
  /** For customers: saved by them (spec 011). */
  is_saved?: boolean;
}

export interface CatalogItemInput {
  name: string;
  price_type: PriceType;
  price: number | null;
  mrp: number | null;
  description: string | null;
  image_url: string | null;
  /** Every photo in order; the first is the cover (image_url). */
  image_urls: string[];
  /** Uploaded videos, shown after the photos. */
  video_urls: string[];
  details: DetailRow[];
  is_visible: boolean;
  tags: TagSet;
}

/** Search tags by language (spec 008). hi = Devanagari, gu = Gujarati, the rest in English letters. */
export type TagLang = "en" | "hi" | "gu" | "hinglish" | "gujlish";
export type TagSet = Record<TagLang, string[]>;

export interface GeneratedTags {
  tags: TagSet;
  model: string;
}

/** One product or service found by customer search (spec 008). */
export interface ItemSearchResult {
  id: number;
  name: string;
  price_label: string;
  description: string | null;
  image_url: string | null;
  kind: CategoryKind;
  shop: { id: number; name: string; area: string | null };
  distance_m: number | null;
  /** The shop's average stars; null until someone rates it. */
  shop_rating: number | null;
  shop_rating_count: number;
  is_saved: boolean;
}

export interface ItemSearchPage {
  query: string;
  located: boolean;
  total: number;
  items: ItemSearchResult[];
}

/** A live offer found by the search (spec 013). */
export interface OfferSearchResult extends Offer {
  distance_m: number | null;
}

export interface OfferSearchPage {
  query: string;
  located: boolean;
  total: number;
  /** Matches per kind of offer, before the kind filter. */
  counts: Record<OfferTypeKey, number>;
  items: OfferSearchResult[];
}

/** A product's or service's own page (spec 012). */
export interface ItemDetail {
  id: number;
  name: string;
  price_label: string;
  mrp_label: string | null;
  discount_percent: number | null;
  description: string | null;
  image_url: string | null;
  image_urls: string[];
  /** Uploaded videos, shown after the photos. */
  video_urls: string[];
  kind: CategoryKind;
  details: DetailRow[];
  is_saved: boolean;
  shop: {
    id: number;
    name: string;
    area: string | null;
    category: Category | null;
    logo_url: string | null;
    distance_m: number | null;
  };
}

export interface CustomerCatalog {
  kind: CategoryKind;
  items: CatalogItem[];
}

/** An area for the Nearby map, e.g. "Satellite, Ahmedabad". */
export interface Place {
  label: string;
  area: string | null;
  city: string | null;
  latitude: number;
  longitude: number;
}

// ---------- AI assistant (spec 014) ----------

export interface ChatCard {
  kind: "item" | "offer" | "shop" | "reel";
  id: number;
  title: string;
  /** Price, or the offer's headline. */
  label: string | null;
  /** Shop and area. */
  detail: string | null;
  /** Category icon name, for when there is no picture. */
  icon: string | null;
  image_url: string | null;
  distance_m: number | null;
  is_saved: boolean;
  /** The shop's average stars; null until someone rates it. */
  rating: number | null;
  rating_count: number;
  /** Words the customer asked for that the shop doesn't mention, e.g. "veg". */
  not_mentioned: string[];
}

/** The search behind an answer that found more than its cards show, for the "See all" button. */
export interface ChatMore {
  kind: "items" | "offers" | "all_offers";
  /** Null in old chats: it may have changed since. */
  total: number | null;
  q: string;
  radius: number | null;
  category: string | null;
  min_price: number | null;
  max_price: number | null;
  minimum_discount: number | null;
  sort: string;
  exact: boolean;
  /** An area the customer named, searched from instead of their location. */
  place: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  cards: ChatCard[];
  /** Cards that can't be shown any more, e.g. offers that ended. */
  gone: number;
  ask_location: boolean;
  more: ChatMore | null;
  created_at: string;
}

export interface ChatSummary {
  id: number;
  title: string;
  updated_at: string;
}

export interface ChatDetail extends ChatSummary {
  messages: ChatMessage[];
}

export interface ChatAnswer {
  chat: ChatSummary;
  question: ChatMessage;
  answer: ChatMessage;
}

/** The admin's choice of AI services for the chat assistant (spec 014). */
export type AiProviderKey = "groq" | "gemini" | "ollama";

export interface AiProvider {
  provider: AiProviderKey;
  enabled: boolean;
  models: string[];
  label: string;
  /** Its key (or, for Ollama, its address) is in the server's .env. */
  ready: boolean;
  default_models: string[];
  address: string | null;
}

export interface AiSettings {
  providers: AiProvider[];
  customised: boolean;
  updated_at: string | null;
  updated_by: string | null;
}
