-- =============================================================================
-- ZIP codes resolve to a market — and geography stops being hard-coded
--
-- Two things drive this migration.
--
-- 1. A homeowner should be able to type a ZIP code and see providers near them.
--    Until now a ZIP proved only which state an address was in; the market was
--    chosen from a dropdown. A dropdown of 37 is workable but it is not what
--    someone reaches for, and it is not a landing page you can link to.
--
-- 2. Coverage will not stop at two states. The previous `zip_state()` function
--    hard-coded numeric ranges in SQL, and `lib/config/geography.ts` hard-coded
--    them again in TypeScript. Adding a third state meant editing code in two
--    places and shipping a deploy. It should be an INSERT.
--
-- WHY ZIP3 PREFIXES RATHER THAN EVERY ZIP
--
-- There are ~3,300 ZIP codes across Texas and Oklahoma and ~41,000 nationally.
-- Storing each one means either buying a dataset or maintaining a very large
-- table by hand, and it would be stale the month after it landed.
--
-- The first three digits of a ZIP — the sectional centre facility — already
-- correspond closely to metropolitan areas, which is exactly the resolution we
-- need. 750–753 is Dallas. 770–775 is Houston. 740–741 is Tulsa. That is ~60
-- rows for two states instead of 3,300, it is legible enough for a person to
-- audit, and it degrades honestly: a prefix that straddles a metro boundary
-- resolves to the larger side, and the homeowner can change the answer.
--
-- Every prefix carries its state, so `zip_state()` becomes a lookup rather than
-- a range check, and a prefix with no market falls through to that state's
-- catch-all. Adding Arkansas is: insert the state, insert its markets, insert
-- its prefixes. No code changes.
-- =============================================================================

create table public.zip_prefixes (
  -- The first three digits of a ZIP code.
  prefix     char(3) primary key check (prefix ~ '^\d{3}$'),
  state_code char(2) not null references public.states (code) on delete cascade,
  /**
   * The metro this prefix belongs to, or null when it is in a covered state but
   * outside any named metro — those resolve to the state's catch-all market.
   */
  market_id  uuid references public.markets (id) on delete set null,
  /** Free-text note about what the prefix covers. Aids auditing. */
  note       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index zip_prefixes_market_idx on public.zip_prefixes (market_id);
create index zip_prefixes_state_idx on public.zip_prefixes (state_code);

create trigger zip_prefixes_set_updated_at
  before update on public.zip_prefixes
  for each row execute function public.set_updated_at();

alter table public.zip_prefixes enable row level security;

create policy "zip prefixes are readable by anyone"
  on public.zip_prefixes for select using (true);
create policy "admins manage zip prefixes"
  on public.zip_prefixes for all using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Texas
-- -----------------------------------------------------------------------------

insert into public.zip_prefixes (prefix, state_code, market_id, note)
select v.prefix, 'TX', m.id, v.note
from (values
  ('733', 'Austin',                 'Austin — administrative ZIPs'),
  ('750', 'Dallas–Fort Worth',      'North Dallas suburbs'),
  ('751', 'Dallas–Fort Worth',      'Dallas'),
  ('752', 'Dallas–Fort Worth',      'Dallas'),
  ('753', 'Dallas–Fort Worth',      'Dallas'),
  ('754', 'Dallas–Fort Worth',      'Greenville and north-east suburbs'),
  ('755', 'Texarkana',              'Texarkana'),
  ('756', 'Tyler–Longview',         'Longview'),
  ('757', 'Tyler–Longview',         'Tyler'),
  ('758', 'Tyler–Longview',         'Palestine'),
  ('759', 'Tyler–Longview',         'Lufkin and deep East Texas'),
  ('760', 'Dallas–Fort Worth',      'Fort Worth'),
  ('761', 'Dallas–Fort Worth',      'Fort Worth'),
  ('762', 'Dallas–Fort Worth',      'Denton'),
  ('763', 'Wichita Falls',          'Wichita Falls'),
  ('764', 'Abilene',                'Eastland'),
  ('765', 'Killeen–Temple',         'Temple and Killeen'),
  ('766', 'Waco',                   'Waco'),
  ('767', 'Waco',                   'Waco'),
  ('768', 'Abilene',                'Brownwood'),
  ('769', 'San Angelo',             'San Angelo'),
  ('770', 'Houston',                'Houston'),
  ('771', 'Houston',                'Houston'),
  ('772', 'Houston',                'Houston'),
  ('773', 'Houston',                'Houston'),
  ('774', 'Houston',                'Houston suburbs'),
  ('775', 'Houston',                'Galveston and the Gulf suburbs'),
  ('776', 'Beaumont–Port Arthur',   'Beaumont'),
  ('777', 'Beaumont–Port Arthur',   'Beaumont'),
  ('778', 'Bryan–College Station',  'Bryan and College Station'),
  ('779', 'Victoria',               'Victoria'),
  ('780', 'San Antonio',            'San Antonio'),
  ('781', 'San Antonio',            'San Antonio'),
  ('782', 'San Antonio',            'San Antonio'),
  ('783', 'Corpus Christi',         'Corpus Christi'),
  ('784', 'Corpus Christi',         'Corpus Christi'),
  ('785', 'Rio Grande Valley',      'McAllen, Brownsville and the valley'),
  ('786', 'Austin',                 'Austin'),
  ('787', 'Austin',                 'Austin'),
  ('788', 'San Antonio',            'Uvalde and Del Rio — nearest covered metro'),
  ('789', 'Austin',                 'Giddings and the Austin fringe'),
  ('790', 'Amarillo',               'Amarillo'),
  ('791', 'Amarillo',               'Amarillo'),
  ('792', 'Lubbock',                'Childress — nearest covered metro'),
  ('793', 'Lubbock',                'Lubbock'),
  ('794', 'Lubbock',                'Lubbock'),
  ('795', 'Abilene',                'Abilene'),
  ('796', 'Abilene',                'Abilene'),
  ('797', 'Midland–Odessa',         'Midland and Odessa'),
  ('798', 'El Paso',                'El Paso'),
  ('799', 'El Paso',                'El Paso'),
  ('885', 'El Paso',                'El Paso — detached block')
) as v(prefix, market_name, note)
join public.markets m on m.name = v.market_name and m.state_code = 'TX';

-- -----------------------------------------------------------------------------
-- Oklahoma
-- -----------------------------------------------------------------------------

insert into public.zip_prefixes (prefix, state_code, market_id, note)
select v.prefix, 'OK', m.id, v.note
from (values
  ('730', 'Oklahoma City', 'Oklahoma City'),
  ('731', 'Oklahoma City', 'Oklahoma City and Norman'),
  ('734', 'Ardmore',       'Ardmore'),
  ('735', 'Lawton',        'Lawton'),
  ('736', 'Enid',          'Clinton — nearest covered metro'),
  ('737', 'Enid',          'Enid'),
  ('738', 'Enid',          'Woodward — nearest covered metro'),
  ('740', 'Tulsa',         'Tulsa'),
  ('741', 'Tulsa',         'Tulsa'),
  ('743', 'Bartlesville',  'Miami and Vinita — nearest covered metro'),
  ('744', 'Muskogee',      'Muskogee'),
  ('745', 'McAlester',     'McAlester'),
  ('746', 'Ponca City',    'Ponca City'),
  ('747', 'Durant',        'Durant'),
  ('748', 'Shawnee',       'Shawnee'),
  ('749', 'McAlester',     'Poteau — nearest covered metro')
) as v(prefix, market_name, note)
join public.markets m on m.name = v.market_name and m.state_code = 'OK';

-- The Oklahoma panhandle has no metro of its own; it belongs to the state's
-- catch-all rather than being pinned to a city hours away.
insert into public.zip_prefixes (prefix, state_code, market_id, note)
values ('739', 'OK', null, 'Guymon and the panhandle — statewide catch-all');

-- Stillwater sits inside the 740 block, so it has no prefix of its own. It
-- remains a selectable market for providers and homeowners; ZIP lookup simply
-- resolves that area to Tulsa, which the homeowner can change.

-- =============================================================================
-- Resolution
-- =============================================================================

/** The state a ZIP belongs to, or null if it is outside our coverage. */
create or replace function public.zip_state(candidate text)
returns char(2)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select zp.state_code
  from public.zip_prefixes zp
  join public.states s on s.code = zp.state_code
  where zp.prefix = left(regexp_replace(coalesce(candidate, ''), '\D', '', 'g'), 3)
    and length(regexp_replace(coalesce(candidate, ''), '\D', '', 'g')) >= 5
    and s.is_active
  limit 1;
$$;

comment on function public.zip_state(text) is
  'State for a ZIP, resolved from the zip_prefixes table. Adding a state is an INSERT, not a deploy.';

/**
 * The market a ZIP resolves to.
 *
 * Falls back to the state's catch-all when the prefix has no metro, so any ZIP
 * in a covered state resolves to something rather than to nothing. Returns null
 * only when the ZIP is genuinely outside our coverage.
 */
create or replace function public.market_for_zip(candidate text)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  digits text;
  found_state char(2);
  found_market uuid;
begin
  digits := regexp_replace(coalesce(candidate, ''), '\D', '', 'g');
  if length(digits) < 5 then
    return null;
  end if;

  select zp.state_code, zp.market_id
    into found_state, found_market
  from public.zip_prefixes zp
  join public.states s on s.code = zp.state_code
  where zp.prefix = left(digits, 3)
    and s.is_active
  limit 1;

  if found_state is null then
    return null;
  end if;

  if found_market is not null then
    -- Guard against a market that has since been deactivated.
    if exists (select 1 from public.markets m where m.id = found_market and m.is_active) then
      return found_market;
    end if;
  end if;

  select m.id into found_market
  from public.markets m
  where m.state_code = found_state and m.is_catch_all and m.is_active;

  return found_market;
end;
$$;

/**
 * One round trip for the whole answer: state, market, and how confident we are.
 *
 * `confidence` is honest rather than decorative. 'metro' means the prefix maps
 * to a named metro; 'state' means we know the state but not the metro, so the
 * homeowner is being offered a catch-all and should probably pick something
 * better if they can.
 */
create or replace function public.resolve_zip(candidate text)
returns table (
  state_code char(2),
  state_name text,
  market_id uuid,
  market_slug text,
  market_name text,
  is_catch_all boolean,
  confidence text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.code,
    s.name,
    m.id,
    m.slug,
    m.name,
    m.is_catch_all,
    case when m.is_catch_all then 'state' else 'metro' end
  from public.markets m
  join public.states s on s.code = m.state_code
  where m.id = public.market_for_zip(candidate);
$$;

grant execute on function public.zip_state(text) to anon, authenticated;
grant execute on function public.market_for_zip(text) to anon, authenticated;
grant execute on function public.resolve_zip(text) to anon, authenticated;
