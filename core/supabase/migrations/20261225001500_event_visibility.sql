-- The dashboard's all-time evidence count uses (code, created_at). A long
-- interval between vacuums makes the index scan revisit the heap for months
-- of new or modified evidence. On the demo this exceeded the RPC timeout.
-- Maintain the visibility map sooner for this write-heavy table only.
-- Keep the exact, unwindowed count and the existing statement timeout.
alter table core.event set (
  autovacuum_vacuum_insert_scale_factor = 0.01,
  autovacuum_vacuum_scale_factor = 0.01
);
