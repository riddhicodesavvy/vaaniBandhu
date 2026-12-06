-- Preserve bounded transcript evidence under the existing assessment RLS.
alter table vb.safety_assessments add column statement text check(char_length(statement)<=2000);
alter table vb.safety_assessments add column evidence jsonb not null default '[]' check(jsonb_typeof(evidence)='array');
