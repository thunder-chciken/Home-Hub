"""
Build Oklahoma towns + ZIP codes from US Census TIGERweb (2020 Census, public domain).

    python scripts/geo/build_oklahoma.py          fetch from TIGERweb, then build
    python scripts/geo/build_oklahoma.py --cached reuse scripts/geo/.cache/*.json

Writes supabase/data/ok-towns.json, ok-zips.json and ok-zip-towns.json, which
scripts/db-seed-towns.mts loads. Needs `pip install shapely`. Re-run once a year
(annexations, new ZIPs). See supabase/migrations/0020_towns_and_zips.sql.
"""
import json, re, math, os, sys, urllib.parse, urllib.request
from shapely.geometry import shape, mapping
from shapely.validation import make_valid
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")
OUT = os.path.join(HERE, "..", "..", "supabase", "data")
BASE = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer"

def fetch(layer, where, fields, offset, page, simplify, name):
    path = os.path.join(CACHE, f"{name}_{offset}.json")
    if "--cached" not in sys.argv:
        q = urllib.parse.urlencode({"where": where, "outFields": fields, "outSR": "4326",
            "maxAllowableOffset": simplify, "geometryPrecision": "5", "resultOffset": offset,
            "resultRecordCount": page, "orderByFields": fields.split(",")[0], "f": "geojson"})
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(f"{BASE}/{layer}/query?{q}", timeout=300) as r, open(path, "wb") as f:
            f.write(r.read())
    return json.load(open(path))["features"]

def fetch_all(layer, where, fields, page, simplify, name):
    out, off = [], 0
    while True:
        feats = fetch(layer, where, fields, off, page, simplify, name)
        out += feats
        if len(feats) < page: return out
        off += page

# Layer 26 = Incorporated Places, 84 = ZIP Code Tabulation Areas. State 40 = Oklahoma.
P = fetch_all(26, "STATE='40'", "GEOID,NAME,BASENAME,LSADC,FUNCSTAT,AREALAND,INTPTLAT,INTPTLON,POP100,HU100", 500, "0.0003", "places")
# Oklahoma ZIP3s: 730-731 and 734-749 (733 is an Austin, TX block).
# Layers 76/78 = Metropolitan / Micropolitan Statistical Areas touching Oklahoma.
CBSA = fetch_all(76, "NAME LIKE '%OK%'", "GEOID,NAME", 100, "0.002", "cbsa_76") + fetch_all(78, "NAME LIKE '%OK%'", "GEOID,NAME", 100, "0.002", "cbsa_78")
Z = fetch_all(84, "(ZCTA5 LIKE '73%' AND ZCTA5 NOT LIKE '733%') OR ZCTA5 LIKE '74%'", "ZCTA5,AREALAND,INTPTLAT,INTPTLON,POP100,HU100", 300, "0.0005", "zcta")
def geom(f):
    g=shape(f["geometry"]);
    return g if g.is_valid else make_valid(g)
def slug(s): return re.sub(r"[^a-z0-9]+","-",s.lower().replace("&","and")).strip("-")
towns={}
for f in P:
    a=f["properties"]; g=geom(f)
    towns[a["GEOID"]]=dict(geoid=a["GEOID"],name=a["BASENAME"],kind="city" if a["LSADC"]=="25" else "town",
        population=int(a["POP100"] or 0),housing_units=int(a["HU100"] or 0),
        land_sq_mi=round((a["AREALAND"] or 0)/2589988.11,2),lat=float(a["INTPTLAT"]),lng=float(a["INTPTLON"]),g=g)
# Metro area: the Census metro/micro area the town's centre point sits in, by
# its first principal city ("Tulsa, OK Metro Area" -> "Tulsa"). None = rural.
from shapely.geometry import Point
areas = [(f["properties"]["NAME"].split(",")[0].split("-")[0].strip(), geom(f)) for f in CBSA]
for t in towns.values():
    pt = Point(t["lng"], t["lat"])
    t["metro_area"] = next((n for n, g in areas if g.contains(pt)), None)
# slugs unique
seen={}
for t in sorted(towns.values(),key=lambda t:-t["population"]):
    s=slug(t["name"]); 
    if s in seen: s=s+"-"+t["geoid"][-5:]
    seen[s]=1; t["slug"]=s
zips={}
for f in Z:
    a=f["properties"]; g=geom(f)
    zips[a["ZCTA5"]]=dict(zip=a["ZCTA5"],lat=float(a["INTPTLAT"]),lng=float(a["INTPTLON"]),population=int(a["POP100"] or 0),housing_units=int(a["HU100"] or 0),g=g)
tl=list(towns.values()); tree=STRtree([t["g"] for t in tl])
links=[]
for z in zips.values():
    zg=z["g"]; za=zg.area or 1
    cands=[]
    for i in tree.query(zg):
        t=tl[i]; ov=zg.intersection(t["g"]).area
        if ov<=0: continue
        share_zip=ov/za; share_town=ov/(t["g"].area or 1)
        est=t["housing_units"]*share_town
        if share_zip>=0.01 or est>=25: cands.append((t,share_zip,share_town,est))
    cands.sort(key=lambda c:-c[3])
    if cands:
        for rank,(t,sz,st,est) in enumerate(cands):
            links.append(dict(zip=z["zip"],geoid=t["geoid"],share_of_zip=round(sz,4),share_of_town=round(st,4),est_homes=round(est),is_primary=rank==0,how="overlap"))
    else:
        # nearest town of any size by centroid
        def d(t): return (t["lat"]-z["lat"])**2+((t["lng"]-z["lng"])*math.cos(math.radians(z["lat"])))**2
        t=min(tl,key=d)
        links.append(dict(zip=z["zip"],geoid=t["geoid"],share_of_zip=0,share_of_town=0,est_homes=0,is_primary=True,how="nearest"))
# each town's main zip (largest share of the town)
main={}
for l in links:
    if l["how"]!="overlap": continue
    if l["geoid"] not in main or l["share_of_town"]>main[l["geoid"]][1]: main[l["geoid"]]=(l["zip"],l["share_of_town"])
for t in tl: t["main_zip"]=main.get(t["geoid"],(None,))[0]
# boundaries out
out_t=[]
for t in tl:
    g=t["g"].simplify(0.0003,preserve_topology=True)
    d={k:v for k,v in t.items() if k!="g"}; d["boundary"]=mapping(g); out_t.append(d)
out_z=[{k:v for k,v in z.items() if k!="g"} for z in zips.values()]
os.makedirs(OUT, exist_ok=True)
for n, d in (("ok-towns", out_t), ("ok-zips", out_z), ("ok-zip-towns", links)):
    json.dump(d, open(os.path.join(OUT, n + ".json"), "w"), separators=(",", ":"))
print(len(out_t),"towns",len(out_z),"zips",len(links),"links", sum(1 for l in links if l["how"]=="nearest"),"nearest-only")
byg={t["geoid"]:t for t in tl}
for zc in ["74011","74012","74014","74055","74008","74037","74033","74429","73034","73069","73099","74074","74119","74436","73949"]:
    ls=[l for l in links if l["zip"]==zc]
    print(zc, " | ".join(f'{byg[l["geoid"]]["name"]}{"*" if l["is_primary"] else ""} {l["est_homes"]} ({l["share_of_zip"]:.0%})' for l in ls[:4]) or "-")
