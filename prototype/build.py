"""Generates the Broken Arrow city-site prototype as one self-contained HTML file.

Fictional data throughout. Photo areas are inline CSS gradients with a simple SVG
roofline -- deliberately no external image URLs, because the whole legal problem with
this product category is that listing photographs belong to whoever took them.
"""

import io

LISTINGS = [
    # price, beds, baths, sqft, address, neighbourhood, dom, flag, hue
    (189_900, 3, 2, 1_248, "1412 S Elm Pl", "Elm Place", 2, "New", 18),
    (214_500, 3, 2, 1_406, "908 W Kenosha St", "Original Town", 11, None, 196),
    (247_000, 4, 2, 1_732, "3301 S Aspen Ave", "Aspen Creek", 5, "Open Sat", 152),
    (268_900, 3, 2, 1_689, "7720 S Olive Ave", "Prairie Creek", 24, "Price cut", 28),
    (295_000, 4, 3, 2_104, "2215 E New Orleans St", "Battle Creek", 8, None, 212),
    (312_500, 4, 3, 2_288, "5604 N Lynn Lane Rd", "Indian Springs", 3, "New", 340),
    (328_000, 4, 3, 2_410, "11002 S Forest Ridge Dr", "Forest Ridge", 17, None, 168),
    (339_900, 3, 2, 2_050, "4418 W Albany St", "Country Lane Estates", 31, "Price cut", 44),
    (355_000, 4, 3, 2_544, "1820 N 9th St", "Rose District North", 6, None, 258),
    (372_500, 4, 3, 2_612, "6109 S Juniper Ave", "Prairie Creek", 13, None, 128),
    (389_000, 5, 3, 2_880, "9315 E Houston St", "Battle Creek", 4, "Open Sat", 8),
    (398_500, 4, 3, 2_745, "2707 W Washington St", "Westlake", 22, None, 188),
    (412_000, 4, 4, 3_015, "14420 S Garnett Rd", "Forest Ridge", 9, None, 302),
    (438_900, 5, 4, 3_260, "3908 N Aspen Ave", "Aspen Creek", 15, "Price cut", 62),
    (455_000, 4, 4, 3_188, "8801 S Elm Pl", "Stone Ridge", 1, "New", 228),
    (479_500, 5, 4, 3_540, "12215 E Kenosha St", "Indian Springs", 27, None, 348),
    (498_000, 5, 4, 3_702, "6620 N Olive Ave", "Country Lane Estates", 19, None, 108),
    (524_900, 5, 4, 3_985, "10140 S Battle Creek Rd", "Battle Creek", 7, "Open Sat", 278),
]

SPONSORS = [
    ("Red Dirt Electric", "Electrical", "Panel upgrades, EV chargers, whole-home surge.", "(918) 555-0142"),
    ("Kenosha Plumbing Co.", "Plumbing", "Slab leaks, water heaters, same-day repairs.", "(918) 555-0188"),
    ("Aspen &amp; Co. Painting", "Painting", "Interior, exterior, cabinet refinishing.", "(918) 555-0119"),
    ("Broken Arrow Remodel", "Remodeling", "Kitchens, baths and whole-home renovation.", "(918) 555-0167"),
    ("Tallgrass Roofing", "Roofing", "Hail inspections and full replacements.", "(918) 555-0134"),
    ("Creek Turnpike Heat &amp; Air", "HVAC", "Tune-ups, changeouts, 24-hour service.", "(918) 555-0155"),
]

DIRECTORY = [
    ("Electrical", [("Jenks Current Electric", "(918) 555-0211"), ("Sapulpa Wiring Works", "(918) 555-0298"),
                    ("Tri-Bolt Electrical", "(918) 555-0233")]),
    ("Plumbing", [("Arrow Drain &amp; Sewer", "(918) 555-0245"), ("Coweta Pipe &amp; Fixture", "(918) 555-0276"),
                  ("Midtown Plumbing", "(918) 555-0281")]),
    ("Painting", [("Lynn Lane Painters", "(918) 555-0302"), ("Two Brothers Finish", "(918) 555-0317")]),
    ("Remodeling", [("Rose District Builders", "(918) 555-0329"), ("Haskell Home Works", "(918) 555-0344"),
                    ("Verdigris Renovation", "(918) 555-0351")]),
    ("Roofing", [("Owasso Ridge Roofing", "(918) 555-0362"), ("Storm Line Exteriors", "(918) 555-0378"),
                 ("Bixby Roof &amp; Gutter", "(918) 555-0385")]),
    ("HVAC", [("Prairie Air Systems", "(918) 555-0393"), ("Catoosa Comfort Co.", "(918) 555-0408")]),
    ("Lawn &amp; Yard", [("Battle Creek Lawn", "(918) 555-0417"), ("Green Country Irrigation", "(918) 555-0426"),
                     ("Tulsa Tree &amp; Stump", "(918) 555-0439")]),
]

FLAG_CLASS = {"New": "flag-new", "Price cut": "flag-cut", "Open Sat": "flag-open"}


def photo(hue: int, i: int) -> str:
    """An abstract roofline over a two-stop gradient. No external image, by design."""
    h2 = (hue + 24) % 360
    return (
        f'<div class="photo" style="background:linear-gradient(160deg,'
        f'hsl({hue} 32% 72%),hsl({h2} 28% 54%))">'
        f'<svg viewBox="0 0 100 60" aria-hidden="true">'
        f'<path d="M12 34 L50 10 L88 34 L88 52 L12 52 Z" fill="rgba(255,255,255,.26)"/>'
        f'<path d="M12 34 L50 10 L88 34" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2"/>'
        f'<rect x="43" y="38" width="14" height="14" fill="rgba(255,255,255,.4)"/>'
        f"</svg></div>"
    )


def card(li, i) -> str:
    price, beds, baths, sqft, addr, hood, dom, flag, hue = li
    flag_html = (
        f'<span class="flag {FLAG_CLASS[flag]}">{flag}</span>' if flag else ""
    )
    return f"""        <article class="card">
          {photo(hue, i)}{flag_html}
          <div class="card-body">
            <p class="price">${price:,}</p>
            <p class="specs">{beds} bd &middot; {baths} ba &middot; {sqft:,} sqft</p>
            <p class="addr">{addr}</p>
            <p class="hood">{hood}</p>
            <p class="dom">{dom} {'day' if dom == 1 else 'days'} on market</p>
          </div>
        </article>"""


def sponsor(s) -> str:
    name, trade, blurb, phone = s
    return f"""        <article class="panel">
          <span class="sponsored">Sponsored</span>
          <h3>{name}</h3>
          <p class="trade">{trade}</p>
          <p class="blurb">{blurb}</p>
          <p class="phone">{phone}</p>
        </article>"""


def dirgroup(g) -> str:
    trade, firms = g
    rows = "".join(
        f'<li><span class="firm">{n}</span><span class="tel">{p}</span></li>' for n, p in firms
    )
    return f'        <div class="dir-group"><h4>{trade}</h4><ul>{rows}</ul></div>'


HTML = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Broken Arrow Homes &amp; Services — prototype</title>
<style>
  :root {{
    --ink:#1d1f21; --ink-soft:#5f6368; --line:#e4e2dd; --page:#faf9f6;
    --accent:#1f5f4f; --accent-soft:#eaf1ee; --gold:#b4873f;
  }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; background:var(--page); color:var(--ink);
    font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; }}
  .wrap {{ max-width:1480px; margin:0 auto; padding:0 28px; }}
  a {{ color:inherit; }}

  header {{ border-bottom:1px solid var(--line); background:#fff; }}
  .bar {{ display:flex; align-items:center; gap:28px; padding:16px 0; }}
  .brand {{ font-size:20px; font-weight:650; letter-spacing:-.015em; }}
  .city {{ font-size:13px; color:var(--ink-soft); border:1px solid var(--line);
    border-radius:999px; padding:5px 12px; }}
  nav {{ margin-left:auto; display:flex; gap:24px; font-size:14px; color:var(--ink-soft); }}

  .hero {{ background:#fff; border-bottom:1px solid var(--line); padding:38px 0 34px; }}
  .hero h1 {{ margin:0 0 6px; font-size:30px; letter-spacing:-.02em; font-weight:650; }}
  .hero p.sub {{ margin:0 0 22px; color:var(--ink-soft); font-size:15px; }}
  .search {{ display:flex; gap:10px; flex-wrap:wrap; }}
  .search input, .search select {{ font:inherit; font-size:14px; padding:11px 13px;
    border:1px solid var(--line); border-radius:7px; background:#fff; color:var(--ink); }}
  .search input {{ flex:1; min-width:240px; }}
  .search button {{ font:inherit; font-size:14px; font-weight:600; padding:11px 24px;
    border:0; border-radius:7px; background:var(--accent); color:#fff; cursor:pointer; }}
  .meta {{ margin:16px 0 0; font-size:13px; color:var(--ink-soft); }}
  .meta b {{ color:var(--ink); font-weight:600; }}

  section.listings {{ padding:34px 0 10px; }}
  .sechead {{ display:flex; align-items:baseline; gap:14px; margin:0 0 18px; }}
  .sechead h2 {{ margin:0; font-size:19px; letter-spacing:-.01em; }}
  .sechead span {{ font-size:13px; color:var(--ink-soft); }}

  /* The six columns, exactly as briefed. */
  .grid {{ display:grid; grid-template-columns:repeat(6,1fr); gap:18px; }}

  .card {{ position:relative; background:#fff; border:1px solid var(--line);
    border-radius:9px; overflow:hidden; }}
  .photo {{ aspect-ratio:4/3; display:grid; place-items:center; }}
  .photo svg {{ width:62%; }}
  .flag {{ position:absolute; top:9px; left:9px; font-size:10.5px; font-weight:700;
    letter-spacing:.05em; text-transform:uppercase; padding:3px 7px; border-radius:4px;
    color:#fff; }}
  .flag-new {{ background:var(--accent); }}
  .flag-cut {{ background:#a8432f; }}
  .flag-open {{ background:var(--gold); }}
  .card-body {{ padding:11px 12px 13px; }}
  .price {{ margin:0; font-size:16.5px; font-weight:680; letter-spacing:-.01em; }}
  .specs {{ margin:3px 0 7px; font-size:12.5px; color:var(--ink-soft); }}
  .addr {{ margin:0; font-size:13px; font-weight:550; }}
  .hood {{ margin:1px 0 0; font-size:12.5px; color:var(--ink-soft); }}
  .dom {{ margin:8px 0 0; font-size:11.5px; color:#8a8f94; }}

  section.sponsors {{ padding:44px 0 0; }}
  .panels {{ display:grid; grid-template-columns:repeat(6,1fr); gap:16px; }}
  .panel {{ background:#fff; border:1.5px solid var(--accent); border-radius:9px;
    padding:15px 15px 17px; position:relative; }}
  .sponsored {{ display:inline-block; font-size:10px; font-weight:750; letter-spacing:.09em;
    text-transform:uppercase; color:#fff; background:var(--accent); padding:3px 7px;
    border-radius:4px; margin-bottom:10px; }}
  .panel h3 {{ margin:0 0 2px; font-size:15px; letter-spacing:-.01em; }}
  .trade {{ margin:0 0 8px; font-size:11.5px; font-weight:650; letter-spacing:.05em;
    text-transform:uppercase; color:var(--accent); }}
  .blurb {{ margin:0 0 11px; font-size:13px; color:var(--ink-soft); }}
  .phone {{ margin:0; font-size:13.5px; font-weight:600; }}

  section.directory {{ padding:40px 0 56px; }}
  .dir {{ display:grid; grid-template-columns:repeat(4,1fr); gap:26px 34px;
    border-top:1px solid var(--line); padding-top:22px; }}
  .dir-group h4 {{ margin:0 0 9px; font-size:12px; letter-spacing:.07em;
    text-transform:uppercase; color:var(--ink-soft); font-weight:650; }}
  .dir-group ul {{ list-style:none; margin:0; padding:0; }}
  .dir-group li {{ display:flex; justify-content:space-between; gap:12px;
    font-size:13.5px; padding:4px 0; border-bottom:1px solid #f0eeea; }}
  .tel {{ color:var(--ink-soft); white-space:nowrap; }}

  footer {{ border-top:1px solid var(--line); background:#fff;
    padding:26px 0 34px; font-size:13px; color:var(--ink-soft); }}
  footer .flinks {{ display:flex; gap:20px; margin-bottom:10px; }}

  @media (max-width:1240px) {{ .grid,.panels {{ grid-template-columns:repeat(4,1fr); }}
    .dir {{ grid-template-columns:repeat(3,1fr); }} }}
  @media (max-width:860px)  {{ .grid,.panels {{ grid-template-columns:repeat(2,1fr); }}
    .dir {{ grid-template-columns:repeat(2,1fr); }} }}
  @media (max-width:560px)  {{ .grid,.panels,.dir {{ grid-template-columns:1fr; }} }}
</style>
</head>
<body>

<header>
  <div class="wrap bar">
    <span class="brand">Broken Arrow Homes</span>
    <span class="city">Broken Arrow, OK &#9662;</span>
    <nav><span>Homes</span><span>Home Services</span><span>Directory</span><span>About</span></nav>
  </div>
</header>

<div class="hero">
  <div class="wrap">
    <h1>Every home for sale in Broken Arrow, and everyone who works on them.</h1>
    <p class="sub">One city. Listings up top, the people who fix things underneath.</p>
    <div class="search">
      <input type="text" placeholder="Neighbourhood, street or ZIP" aria-label="Search">
      <select aria-label="Price"><option>Any price</option><option>Under $250k</option>
        <option>$250k&ndash;$400k</option><option>$400k+</option></select>
      <select aria-label="Beds"><option>Any beds</option><option>2+</option>
        <option>3+</option><option>4+</option></select>
      <select aria-label="Neighbourhood"><option>All neighbourhoods</option>
        <option>Battle Creek</option><option>Forest Ridge</option>
        <option>Prairie Creek</option><option>Indian Springs</option></select>
      <button>Search</button>
    </div>
    <p class="meta">Updated weekly &middot; <b>142</b> active listings &middot; last refreshed Monday</p>
  </div>
</div>

<div class="wrap">

  <section class="listings">
    <div class="sechead"><h2>Homes for sale</h2><span>Showing 18 of 142</span></div>
    <div class="grid">
{chr(10).join(card(li, i) for i, li in enumerate(LISTINGS))}
    </div>
  </section>

  <section class="sponsors">
    <div class="sechead"><h2>Home services in Broken Arrow</h2>
      <span>Paid placements &middot; these businesses advertise on this page</span></div>
    <div class="panels">
{chr(10).join(sponsor(s) for s in SPONSORS)}
    </div>
  </section>

  <section class="directory">
    <div class="sechead"><h2>Full directory</h2>
      <span>Every other home-service business we know of in Broken Arrow</span></div>
    <div class="dir">
{chr(10).join(dirgroup(g) for g in DIRECTORY)}
    </div>
  </section>

</div>

<footer>
  <div class="wrap">
    <div class="flinks"><span>About</span><span>Advertise</span><span>Contact</span>
      <span>Privacy</span><span>Terms</span></div>
    <p>&copy; 2026 Broken Arrow Homes &middot; Serving Broken Arrow, Oklahoma.
      Prototype &mdash; all listings, businesses and phone numbers on this page are fictional.</p>
  </div>
</footer>

</body>
</html>
"""

io.open("index.html", "w", encoding="utf-8").write(HTML)
print("wrote index.html", len(HTML), "bytes")
