-- Adds the call-outcome statuses agents were previously recording as free-text
-- transition notes: ringing, switched off, whatsapp contacted and invalid number.
--
-- Each value is anchored to a pre-existing label so the statements do not depend
-- on each other, which keeps them safe inside a single transaction block.
-- Anchoring in reverse puts the three retryable outcomes directly after
-- 'assigned', giving this final enum order:
--
--   new, assigned, ringing, switched_off, whatsapp_contacted,
--   follow_up, interested, call_denied, invalid_number, closed, lost
--
-- That order doubles as the agent calling queue: `order by status` surfaces the
-- leads that still need a call before the ones that are already settled.

alter type public.lead_status add value if not exists 'whatsapp_contacted' after 'assigned';
alter type public.lead_status add value if not exists 'switched_off' after 'assigned';
alter type public.lead_status add value if not exists 'ringing' after 'assigned';
alter type public.lead_status add value if not exists 'invalid_number' after 'call_denied';
