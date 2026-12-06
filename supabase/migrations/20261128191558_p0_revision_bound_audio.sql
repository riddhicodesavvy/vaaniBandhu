alter table vb.audio_assets add column record_bindings jsonb not null default '[]' check(jsonb_typeof(record_bindings)='array');
