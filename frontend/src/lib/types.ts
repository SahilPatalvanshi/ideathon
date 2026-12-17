export type Role = "admin" | "shopkeeper" | "customer";

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  area: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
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
}

export type OfferTypeKey =
  | "percentage"
  | "flat"
  | "buy_x_get_y"
  | "combo"
  | "special_price"
  | "free_gift"
  | "free_delivery"
  | "up_to"
  | "festival"
  | "quantity"
  | "group"
  | "food_experience"
  | "voucher"
  | "social"
  | "lucky_draw"
  | "custom";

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
  start_date: string;
  end_date: string;
  status: OfferStatus;
  is_active: boolean;
  /** Only for shopkeepers (own offers) and admins. */
  views?: number | null;
  viewers?: number | null;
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

/** What a shopkeeper may see about a viewer (no email or phone). */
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

export interface Reel {
  id: number;
  caption: string | null;
  video_url: string;
  thumbnail_url: string | null;
  views: number;
  likes: number;
  saves: number;
  created_at: string;
  shop_id: number;
  shop_name: string | null;
  offer: Offer | null;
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

export interface ShopkeeperDashboard {
  shop: Shop | null;
  totals: Record<
    | "reels"
    | "views"
    | "likes"
    | "reel_saves"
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
