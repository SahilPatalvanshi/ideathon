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

export interface Offer {
  id: number;
  title: string;
  description: string | null;
  discount_percent: number;
  start_date: string;
  end_date: string;
  shop_id: number;
  shop_name: string | null;
  shop_area: string | null;
  is_active: boolean;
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
    "reels" | "views" | "likes" | "reel_saves" | "shop_saves" | "active_offers" | "expired_offers",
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
