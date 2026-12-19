-- Premium/vitalício guarda até 3 brasas (MAX_BRASAS_VITALICIO, talentos.ts, desde 27/11).
-- A trava original (20261123) aceitava só 0..2: ao ganhar a 3ª brasa o banco recusava a gravação inteira
-- (dia não concluía, chama voltava). Caso real: 18/12 23h11, dia 18 → chama 7.
alter table public.chama_perfil drop constraint if exists chama_perfil_brasas_check;
alter table public.chama_perfil add constraint chama_perfil_brasas_check check (brasas between 0 and 3);
