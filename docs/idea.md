# Local Shop Discovery Web App: MVP Idea

> **One line:** Help people find the right product, at the right nearby shop, with the right offer — all in one place.

---

## The Problem

When someone wants to buy something locally (for example, shoes), they have to jump between many apps:

- **Google** shows the shop's address and phone number, but not its products, stock or offers.
- **Instagram** shows product reels, but many videos are old and show offers that have already ended.
- **Shop websites:** many small shops don't have one, and the ones that exist are often out of date.
- **Visiting shops:** people still walk from shop to shop just to compare prices.

| # | Problem | What it means |
|---|---|---|
| 1 | **Scattered information** | Shop details, products, prices, videos and offers are spread across different apps. |
| 2 | **Outdated offers** | Instagram posts often show discounts that have already expired. |
| 3 | **Limited product information** | Google shows the shop, but not what it sells or whether it is in stock. |
| 4 | **Time-consuming search** | People switch between Google, Instagram and websites to make one decision. |
| 5 | **Hard to discover local shops** | People don't know which nearby shop sells what they need. |

**For shopkeepers:** small shops have no easy, cheap way to show their products online. Paying influencers is expensive, and building a website is hard.

**Our answer:** one web app where shopkeepers promote their own shop, reels and offers for free, and customers find everything in one place.

---

## Two Sides of the App

The web app has two sides:

- **Shopkeepers** put their shop online, upload reels and run offers.
- **Customers** browse, search, watch reels, find offers and save what they like.

```mermaid
flowchart LR
    SK["Shopkeeper<br/>Shop profile, reels, offers, insights"] --> APP[["Web App"]]
    APP --> CU["Customer<br/>Profile, categories, search, reels, offers, location, save"]
```

---

## 1. Shopkeeper Side (MVP)

### Shop profile
The shopkeeper adds and edits their shop details:

- Shop name
- Shop details (short description, opening hours)
- Category (clothes, shoes, electronics, and so on)
- Location / address
- Phone number
- Instagram handle
- Google Maps link

### Reels
- Upload short product videos.
- Add a caption to each reel.
- **Attach an offer** to a reel (for example, a reel of new shoes with "20% off till 20 December").
- Edit or delete their reels.

### Offers
- Add an offer: title, discount, start date and end date.
- Edit or delete an offer.
- An offer **expires automatically** after its end date and is no longer shown to customers.

### Insights page
One dashboard where the shopkeeper sees everything and manages it directly:

- Views, likes and saves for each reel
- Active and expired offers
- How many customers saved the shop
- Quick buttons: **Edit shop**, **Upload reel**, **Add offer**

---

## 2. Customer Side (MVP)

### Customer profile
- Sign up and log in.
- Profile details: name, phone or email, and area / location.
- One place to see saved shops, reels and offers.
- Edit profile details.

### Categories
Browse shops by category, such as clothes, shoes, electronics or accessories.

### Search bar
Search in different ways:

- By **product** (for example, "shoes")
- By **shop name**
- By **category**
- By **area / near me**
- By **offer** (shows active offers that shopkeepers have created, for example "50% off shoes")

### Reels section
- A scrolling feed of reels from shops.
- **Offer reels:** reels with an offer attached show an offer badge (discount and end date).
- **Compare offers:** customers can compare the different offers attached to reels side by side, for example all shoe offers from different shops, with the discount, end date, shop name and distance.
- **Tap to open the shop:** when someone finds an offer reel, one tap opens that shop's details page directly, showing the offer, the shop's details, its other reels, phone, Instagram, the **Open in Google Maps** button and the **Save** button.

### Offers
- Offers are created by shopkeepers from their side of the app.
- Only **active** offers are shown.
- Each offer shows its end date.

### Location
- See nearby shops with their address.
- An **Open in Google Maps** button for directions.

### Save button
- Save shops, reels and offers.
- See everything saved on the **Saved** page.

---

## 3. Pages

| Side | Page | What it shows |
|---|---|---|
| Shopkeeper | Sign up / Login | Create an account or log in |
| Shopkeeper | Shop profile | Name, details, category, location, phone, Instagram, Google Maps link |
| Shopkeeper | Reels | Upload, edit and delete reels; attach an offer to a reel |
| Shopkeeper | Offers | Add, edit and delete offers |
| Shopkeeper | Insights | Reel views, likes, saves, offer status, quick actions |
| Customer | Sign up / Login | Create an account or log in |
| Customer | Profile | Name, phone or email, area, edit details |
| Customer | Home | Categories, featured reels and offers |
| Customer | Search results | Shops, reels and offers matching a product, shop name, category, area or offer |
| Customer | Reels | Scrolling reel feed with offer badges; tap an offer reel to open its shop |
| Customer | Compare offers | Offers attached to reels, side by side: discount, end date, shop, distance |
| Customer | Offers | All active offers |
| Customer | Shop page | Shop details, its reels, its offers, map button, save button |
| Customer | Saved | Saved shops, reels and offers |

---

## 4. How It Works

### Shopkeeper flow

```mermaid
flowchart LR
    A[Sign up] --> B[Set up shop profile] --> D[Add offers] --> C[Upload reels<br/>with an offer attached] --> E[Check insights]
```

### Customer flow

```mermaid
flowchart LR
    S[Sign up / Log in] --> A[Open app] --> B{Pick a category<br/>or search}
    B --> C[Watch a reel<br/>or see an offer]
    C --> G[Compare offers<br/>from different shops]
    C --> D[Tap the offer reel:<br/>shop details page opens]
    G --> D
    D --> E[Save it]
    D --> F[Open in Google Maps]
```

### Offer reel to shop

```mermaid
flowchart LR
    R["Reel with offer badge<br/>20% off shoes, ends 20 Dec"] -->|tap| S["Shop details page"]
    S --> S1[Offer details]
    S --> S2[Shop info, phone, Instagram]
    S --> S3[Other reels from this shop]
    S --> S4[Open in Google Maps]
    S --> S5[Save]
```

---

## 5. Not in the MVP (Later)

- Reviews and ratings
- Chat between customers and shopkeepers
- Online orders and payments
- AI recommendations
- Product catalogue with stock
