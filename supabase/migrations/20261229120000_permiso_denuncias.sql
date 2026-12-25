-- Trasteo · El Panel de administración no podía leer las denuncias («permission denied for table song_reports»):
-- faltaba el permiso de lectura de la tabla. Quién puede ver cada fila lo sigue decidiendo la regla RLS
-- song_reports_admin_read (solo administradores), así que nadie más ve las denuncias. Seguro de ejecutar varias veces.
begin;
alter table public.song_reports enable row level security;
grant select on public.song_reports to authenticated;
commit;
