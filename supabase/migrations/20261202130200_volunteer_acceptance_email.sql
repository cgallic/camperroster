-- Accept or not accept a volunteer application, and email the accepted
-- volunteer their next steps.
--
-- staff_applications.status has no check constraint. The app now writes two
-- more values to it: 'accepted' and 'not_accepted', next to the existing
-- 'submitted', 'references_pending' and 'past_volunteer'. These columns record
-- who made the call and when, and which email went out with it.
--
-- Additive and idempotent: every statement can run twice.

alter table public.staff_applications
  add column if not exists decided_by uuid,
  add column if not exists decided_at timestamptz,
  add column if not exists decision_message_id uuid references public.outgoing_messages(id) on delete set null;

comment on column public.staff_applications.decided_by is
  'auth user id of the director or registrar who last set status to accepted or not_accepted.';
comment on column public.staff_applications.decided_at is
  'When status was last set to accepted or not_accepted.';
comment on column public.staff_applications.decision_message_id is
  'The acceptance email (outgoing_messages row) sent when the volunteer was accepted.';

-- Camp Hope's acceptance emails, with its own requirements and recommendation
-- form links in place of the placeholders in the shipped default. Inserted only
-- when the camp has no template with that code, so edited wording is kept.
insert into public.email_templates (camp_id, code, name, subject, body, merge_keys)
select c.id, t.code, t.name, t.subject, t.body, '["first_name", "camp_name"]'::jsonb
  from public.camps c
 cross join (values
   (
     'volunteer_accepted_adult',
     'Volunteer accepted (adult)',
     'You''re confirmed to serve at {{camp_name}}',
     $body$Hi {{first_name}},

Thank you for applying to serve at {{camp_name}}. We're glad to confirm you as a volunteer.

Before camp, adult volunteers (18+) need to finish a few steps:

Read the volunteer requirements and complete each step:
https://docs.google.com/document/d/1iTb1x99kkmPN1uIwtYP9Jkue3UntbBePSTEP-QooTfQ/edit?usp=sharing

Please complete them by July 1.

Reply to this email with any questions.

{{camp_name}}$body$
   ),
   (
     'volunteer_accepted_teen',
     'Volunteer accepted (teen)',
     'You''re confirmed to serve at {{camp_name}}',
     $body$Hi {{first_name}},

Thank you for applying to serve at {{camp_name}}. We're glad to confirm you as a teen volunteer.

Before camp, teen volunteers need a recommendation form on file. If we don't have yours yet, here is how to send it:

Download the High School Volunteer Recommendation Form:
https://www.camphoperegistration.com/wp-content/uploads/2026/02/Camp-Hope-High-School-Volunteer-Recommendation-Form-2026.pdf

Scan or photograph the completed form and upload it here:
https://form.jotform.com/211527447357055

Please complete it by July 1.

Reply to this email with any questions.

{{camp_name}}$body$
   )
 ) as t(code, name, subject, body)
 where c.id = '52613766-4748-43b3-be34-9aeef50a2a91'
on conflict (camp_id, code) do nothing;
