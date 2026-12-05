# Prompt for ChatGPT — Broken Arrow city site prototype

Paste everything below the line into ChatGPT.

---

Build me a single self-contained HTML file — all CSS inline in a `<style>` block, no
external files, no frameworks, no CDN links, no build step. I want to open it in a browser
and see a finished-looking page. Use fictional placeholder content throughout. No logos.

## What it is

The home page of a **city-based real estate and local services website** for **Broken
Arrow, Oklahoma**. The idea is one site per city: real estate is the main attraction, and
locally owned home-service businesses are underneath it. This is the Broken Arrow edition.

## Page structure, top to bottom

**1. Header**
Site name (invent something plain, no logo), a city selector showing "Broken Arrow, OK",
and simple nav: Homes · Home Services · Directory · About. Keep it light.

**2. Hero strip**
One line stating what the site is, and a search bar with filters for price, beds and
neighbourhood. Underneath, a small line reading "Updated weekly · 142 active listings".

**3. THE MAIN EVENT — the listings grid**
This is the part I care most about, so get it right:

- **Six columns across**, as many rows as needed. Show **18 property cards** — three full
  rows of six.
- Each card: a photo area, price, beds/baths/square feet, street address, neighbourhood,
  and a small "days on market" tag.
- A few cards should carry a status flag — "New", "Price cut", "Open Sat".
- **For the photos, do NOT link to any external image URL.** Generate each one as an inline
  CSS gradient or inline SVG — a simple abstract house shape or a coloured block is fine.
  Vary the colours so the grid doesn't look flat.
- Prices should be realistic for Broken Arrow, Oklahoma: mostly $185,000 to $525,000.
- Use real Broken Arrow street and neighbourhood names so it feels local — Aspen Ave,
  Kenosha St, Elm Place, New Orleans St, Olive Ave, Battle Creek, Forest Ridge,
  Country Lane Estates, Prairie Creek, Indian Springs.

**IMPORTANT — show me the six-column grid honestly.** Make it a real six-across grid on a
desktop screen. Then, below the page, add a short note in plain text telling me what that
grid actually does on a phone and how many columns you would really use at each screen
size. I want to see the six columns AND be told the truth about them.

**4. Section: Home Services — PAID placements**
Directly above the footer. A row of **sponsored panels** for local home-service businesses
who pay to appear on the city's front page. Six panels: an electrician, a plumber, a
painter, a remodeler, a roofer, an HVAC company. Invent the business names.

- Each panel: business name, trade, a one-line description, a phone number, and a visible
  **"Sponsored"** label. The label must be obvious, not hidden — this is paid advertising
  and it has to look like it.
- Make these visually distinct from the free listings below them, so it's clear what money
  bought.

**5. Section: Full directory — the businesses who don't pay**
Under the sponsored panels. A plain, compact list of around 20 more local businesses
grouped by trade (Electrical, Plumbing, Painting, Remodeling, Roofing, HVAC, Lawn & Yard).
Name and phone number only — deliberately plainer than the paid panels above.

**6. Footer**
Minimal. Site name, the city, a few dead links, a copyright line.

## Style

Clean and modern, not corporate-blue, not a WordPress template. Good typography. Plenty of
white space. It should look like a real product someone shipped, not a wireframe. Pick a
restrained palette and stick to it.

## Finally

After the HTML, in plain text, answer these three questions in a couple of sentences each:

1. What does the six-column grid genuinely look like on a 390px-wide phone, and what would
   you do instead?
2. With 18 listings above the fold area and the paid panels pushed all the way down to just
   above the footer, how far does a visitor have to scroll before they see anything a
   business paid for?
3. If the listings are only refreshed weekly, what does a visitor experience when they
   click a home that sold on Tuesday?
