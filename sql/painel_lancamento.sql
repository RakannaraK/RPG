-- Painel do lançamento (F69-D). SÓ LEITURA: apenas SELECT, só contagens.
-- Rodar toda segunda: psql "$DB" -X -f sql/painel_lancamento.sql

SET TIME ZONE 'America/Sao_Paulo';

\echo '1. Contas criadas por semana (últimas 10, sem anônimas)'
SELECT date_trunc('week', created_at)::date AS semana, count(*) AS contas
FROM auth.users
WHERE NOT coalesce(is_anonymous, false) AND created_at >= date_trunc('week', now()) - interval '9 weeks'
GROUP BY 1 ORDER BY 1 DESC;

\echo '2. Convidados (anônimas) por semana'
SELECT date_trunc('week', created_at)::date AS semana, count(*) AS convidados
FROM auth.users
WHERE coalesce(is_anonymous, false) AND created_at >= date_trunc('week', now()) - interval '9 weeks'
GROUP BY 1 ORDER BY 1 DESC;

\echo '3. Origem do cadastro, últimos 30 dias'
SELECT coalesce(raw_user_meta_data->>'origem', '(sem origem)') AS origem, count(*) AS contas
FROM auth.users
WHERE NOT coalesce(is_anonymous, false) AND created_at >= now() - interval '30 days'
GROUP BY 1 ORDER BY 2 DESC;

\echo '4. Mesas criadas por semana (últimas 10)'
SELECT date_trunc('week', created_at)::date AS semana, count(*) AS mesas
FROM mesas
WHERE created_at >= date_trunc('week', now()) - interval '9 weeks'
GROUP BY 1 ORDER BY 1 DESC;

\echo '5. Mesas ativas (3+ membros e ao menos 1 rolagem na semana): atual e 3 anteriores'
SELECT s::date AS semana, count(ativas.mesa_id) AS mesas_ativas
FROM generate_series(date_trunc('week', now()) - interval '3 weeks', date_trunc('week', now()), interval '1 week') s
LEFT JOIN LATERAL (
  SELECT r.mesa_id FROM rolagens r
  WHERE r.created_at >= s AND r.created_at < s + interval '1 week'
    AND (SELECT count(*) FROM membros_mesa m WHERE m.mesa_id = r.mesa_id) >= 3
  GROUP BY r.mesa_id
) ativas ON true
GROUP BY 1 ORDER BY 1 DESC;

\echo '6. Ativação: contas dos últimos 30 dias que são membro de alguma mesa'
SELECT count(*) AS contas_30d,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM membros_mesa m WHERE m.usuario_id = u.id)) AS em_alguma_mesa
FROM auth.users u
WHERE NOT coalesce(u.is_anonymous, false) AND u.created_at >= now() - interval '30 days';
