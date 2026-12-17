# Specs and roadmap

Features are built with [GitHub Spec Kit](https://github.com/github/spec-kit). Each feature has a
folder here with `spec.md` (what and why), `plan.md` (how) and `tasks.md` (steps). The rules every
feature follows are in the [constitution](../.specify/memory/constitution.md), and the product idea
is in [`docs/idea.md`](../docs/idea.md).

## Features

| # | Feature | Idea section | Status |
|---|---|---|---|
| [001](001-auth-role-access/spec.md) | Login, logout, signup and role-based access (admin, shopkeeper, customer); admin user management; role dashboards; full MVP database | Sign up / Login pages, Insights, Customer home and profile | ✅ Done |
| 002 | Shop profile: shopkeeper creates and edits shop details | 1. Shop profile | Next |
| 003 | Offers: add, edit, delete; auto-expiry | 1. Offers, 2. Offers | Planned |
| 004 | Reels: upload, caption, attach an offer, edit, delete | 1. Reels | Planned |
| 005 | Shop page for customers: details, reels, offers, Google Maps, save | Customer shop page | Planned |
| 006 | Reel feed with offer badges; tap to open the shop | 2. Reels section | Planned |
| 007 | Search by product, shop, category, area or offer; browse by category | 2. Search bar, Categories | Planned |
| 008 | Compare offers side by side (discount, end date, shop, distance) | 2. Compare offers | Planned |
| 009 | Saved page: shops, reels and offers | 2. Save button | Planned |
| 010 | Location: nearby shops and distance | 2. Location | Planned |

Not in the MVP (from the idea): reviews and ratings, chat, online orders and payments, AI
recommendations, product catalogue with stock.

## Starting the next feature

In Claude Code:

```text
/speckit-specify Shop profile: a shopkeeper creates and edits their shop (name, details, category, address, phone, Instagram, Google Maps link)
/speckit-plan
/speckit-tasks
/speckit-implement
```
