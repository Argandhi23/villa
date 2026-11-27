---
name: villa-design-system
description: Use when creating, editing, reviewing, or styling any UI component, page, layout, print view, or Tailwind/shadcn theme in Villa Pondok Rummi.
---

# Villa Pondok Rummi — Design System Guard

Enforce the **Warm Tropical Minimalist (Linen & Earth)** aesthetic for Customer pages and **Quiet Operational Clarity** for Admin pages. **Violating the letter of these rules is violating the spirit of the design.**

Read `docs/04-design-system.md` for full token definitions and page wireframes. Pair with workspace skills `shadcn` and `impeccable` for component craft and audits.

## Non-Negotiable Visual Contract

1. **Semantic Tokens Only — Never Hardcode Hex Literals in Components**
   - Map the palette once in `src/app/globals.css` (`@theme inline` + CSS variables from `docs/04-design-system.md`): Canvas `#FAF8F4` (`bg-background`), Sand `#F2EDE4` (`bg-secondary`/`bg-muted`), Card `#FFFFFF` (`bg-card`), Hairline `#E5DDD0` (`border-border`), Ink `#1F1D1A` (`text-foreground`), Muted `#635D54` (`text-muted-foreground`), Deep Olive `#3A4D39` (`bg-primary`), Terracotta `#A05A3C` (`--accent-terracotta`, rare emphasis only).
   - Use semantic utility classes (`bg-background`, `bg-card`, `text-foreground`, `border-border`, `bg-primary`) in JSX — **not** scattered `bg-[#FAF8F4]` arbitrary hex classes.

2. **Typography & `tabular-nums`**
   - Display Serif (`Cormorant Garamond` / `Instrument Serif`, `font-serif`) ONLY for Customer hero and section headings.
   - `Plus Jakarta Sans` (`font-sans`) for all body copy, labels, forms, prices, buttons, and the **entire** Admin panel.
   - Apply `tabular-nums` on every Rupiah amount (`id-ID`), night count, KPI, calendar price, and table date/number.

3. **Editorial Restraint Over AI-Slop Cards**
   - Radii: `rounded-md` (buttons/inputs) and `rounded-lg` (cards/photos). `rounded-full` ONLY for small status pills/avatars. **No `rounded-2xl`/`rounded-3xl` boxes.**
   - Elevation: flat hairline borders (`border border-border`) + surface contrast. **No `shadow-lg`/`shadow-xl`/`shadow-2xl`** on static cards (`shadow-sm` only for popovers/modals).
   - Featured facilities: clean 2–3 column hairline-divided list with bare monochrome `lucide-react` icons (`strokeWidth={1.5}`) — **NOT** boxed icon-in-square/circle bento cards.
   - Zero purple/indigo/cyan gradients, zero glassmorphism cards over images, zero floating blobs, zero emoji/SaaS hero pills (`"✨ #1 Villa"`), zero fabricated stats (`"500+ Tamu"`, `"4.9★"`).

4. **100% Dynamic Data & Canonical Indonesian Routes**
   - Never hardcode fallback facility claims (e.g., assuming a private pool exists when `villa_facilities` doesn't list it) or hardcoded prices/capacities as truth — accept DB props from `villa_settings`/`villa_facilities`/`villa_gallery`.
   - Hide empty gallery category tabs automatically.
   - Always include the Homepage **Quick Availability Bar** and **mobile sticky booking bar** (`< 768px`).
   - Canonical routes ONLY: `/`, `/galeri`, `/booking`, `/cek-pesanan`, `/admin/login`, `/admin`, `/admin/pemesanan`, `/admin/jadwal`, `/admin/pelanggan`, `/admin/pembayaran`, `/admin/laporan`, `/admin/pengaturan`.

## Rationalization Table & Red Flags

| Excuse | Reality |
| :--- | :--- |
| "Hardcoding `bg-[#FAF8F4]` is faster for a quick mockup" | Breaks theme tokens and creates cleanup debt. Use `bg-background` / `border-border` / `bg-primary`. |
| "Wrapping each facility in a `rounded-xl` card with an icon box looks polished" | That is textbook AI-slop bento styling. Use editorial hairline rows with bare `strokeWidth={1.5}` icons. |
| "I'll add a default pool & 4-bedroom fallback so the hero isn't empty" | Fabricating unverified villa specs misleads real guests. Pass props from `villa_settings` and render an honest empty state if missing. |
| "I'll link to `/ketersediaan` or `/admin/bookings`" | Wrong route. Use canonical Indonesian routes (`/booking`, `/admin/pemesanan`). |

**Red Flags — STOP and fix immediately:** arbitrary `#FAF8F4` hex in TSX, `rounded-2xl`, `shadow-xl`, `backdrop-blur` cards, icon-in-box grids, hardcoded amenities, English UI copy, or missing `tabular-nums` on Rupiah.
