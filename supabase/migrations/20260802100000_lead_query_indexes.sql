-- Composite indexes matching the orderings the hot pages actually ask for.
-- The existing indexes cover single columns, so Postgres can use them to filter
-- but still has to sort the matching rows on every page load. At the current
-- data size that sort is cheap; these keep it cheap as lead volume grows.

-- Agent calling queue: filter by agent, then order by status, created_at, id.
create index if not exists leads_agent_queue_idx
  on public.leads (assigned_agent_id, status, created_at, id);

-- Admin lead list default ordering, with and without a status filter.
create index if not exists leads_created_at_desc_idx
  on public.leads (created_at desc, id desc);
create index if not exists leads_status_created_at_idx
  on public.leads (status, created_at desc);

-- Agent performance report: every status change a given agent made, in order.
create index if not exists lead_status_change_logs_changed_by_idx
  on public.lead_status_change_logs (changed_by, created_at);

-- Agent dashboard and leads page: that agent's pending follow-ups.
create index if not exists follow_up_tasks_agent_status_due_idx
  on public.follow_up_tasks (assigned_agent_id, status, due_at);
