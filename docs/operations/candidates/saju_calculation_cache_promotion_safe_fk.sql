-- Cache ownership is verified on read/write, not by a composite FK: guest promotion can transfer a revision's subject.
alter table saju_calculation_cache_private.current_chart
 drop constraint current_chart_birth_revision_id_subject_id_fkey,
 add constraint current_chart_birth_revision_fkey foreign key (birth_revision_id) references public.birth_profile_revisions(id) on delete cascade,
 add constraint current_chart_subject_fkey foreign key (subject_id) references public.subjects(id) on delete cascade;
