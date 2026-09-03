-- =============================================================================
-- States get an explicit display order
--
-- `coverageLabel()` listed states alphabetically, producing "Oklahoma and
-- Texas" while the config constant said "Texas and Oklahoma". Neither is wrong
-- as English; having both in one product is.
--
-- Alphabetical is also the wrong default: the order should reflect where the
-- business actually operates, with the anchor market first, and that is a
-- judgement rather than a sort. Making it a column means a third state slots in
-- wherever it belongs instead of wherever its name falls.
-- =============================================================================

alter table public.states
  add column if not exists display_order integer not null default 100;

update public.states set display_order = 1 where code = 'TX';
update public.states set display_order = 2 where code = 'OK';

create index states_display_order_idx on public.states (display_order) where is_active;
