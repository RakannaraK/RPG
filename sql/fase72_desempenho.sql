-- ============================================================================
-- Fase 72 — Desempenho: índices e políticas que não recalculam o login por linha
-- ----------------------------------------------------------------------------
-- Idempotente e só de acréscimo: não apaga nem altera nenhum dado.
-- 1) Índices nas colunas que o site filtra e que o RLS consulta.
-- 2) Troca `auth.uid()` por `(select auth.uid())` nas políticas: o resultado é o
--    mesmo, mas o banco calcula uma vez por consulta em vez de uma vez por linha.
-- ============================================================================

-- ─── 1) Índices ─────────────────────────────────────────────────────────────
-- quem é membro de quê (minhas_mesas(), usada por quase toda política)
CREATE INDEX IF NOT EXISTS membros_mesa_usuario    ON public.membros_mesa (usuario_id);
CREATE INDEX IF NOT EXISTS mesas_criador           ON public.mesas (criador_id);
-- sistema da mesa
CREATE INDEX IF NOT EXISTS sistemas_mesa           ON public.sistemas (mesa_id);
CREATE INDEX IF NOT EXISTS atributos_sistema       ON public.atributos (sistema_id);
CREATE INDEX IF NOT EXISTS pericias_sistema        ON public.pericias (sistema_id);
CREATE INDEX IF NOT EXISTS racas_sistema           ON public.racas (sistema_id);
CREATE INDEX IF NOT EXISTS classes_sistema         ON public.classes (sistema_id);
CREATE INDEX IF NOT EXISTS habilidades_sistema     ON public.habilidades (sistema_id);
CREATE INDEX IF NOT EXISTS pools_sistema           ON public.pools (sistema_id);
CREATE INDEX IF NOT EXISTS linhas_poder_sistema    ON public.linhas_poder (sistema_id);
CREATE INDEX IF NOT EXISTS recompensas_sistema     ON public.recompensas_nivel (sistema_id);
CREATE INDEX IF NOT EXISTS modificadores_raca       ON public.modificadores (raca_id)       WHERE raca_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS modificadores_classe     ON public.modificadores (classe_id)     WHERE classe_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS modificadores_habilidade ON public.modificadores (habilidade_id) WHERE habilidade_id IS NOT NULL;
-- fichas e o que pende delas
CREATE INDEX IF NOT EXISTS fichas_dono             ON public.fichas (dono_id);
CREATE INDEX IF NOT EXISTS itens_ficha_ficha       ON public.itens_ficha (ficha_id);
CREATE INDEX IF NOT EXISTS imagens_ficha_ficha     ON public.imagens_ficha (ficha_id);
CREATE INDEX IF NOT EXISTS descansos_log_ficha     ON public.descansos_log (ficha_id);
CREATE INDEX IF NOT EXISTS xp_log_ficha            ON public.xp_log (ficha_id);
CREATE INDEX IF NOT EXISTS projetos_ficha_ficha    ON public.projetos_ficha (ficha_id);
-- sessão, rolagens e combate
CREATE INDEX IF NOT EXISTS rolagens_sessao         ON public.rolagens (sessao_id) WHERE sessao_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS rolagens_ficha          ON public.rolagens (ficha_id)  WHERE ficha_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS encontros_mesa          ON public.encontros (mesa_id);
CREATE INDEX IF NOT EXISTS encontros_sessao        ON public.encontros (sessao_id);
CREATE INDEX IF NOT EXISTS combatentes_encontro    ON public.combatentes (encontro_id);
CREATE INDEX IF NOT EXISTS combatentes_ficha       ON public.combatentes (ficha_id);
CREATE INDEX IF NOT EXISTS condicoes_ativas_combatente ON public.condicoes_ativas (combatente_id);
CREATE INDEX IF NOT EXISTS desafios_mesa           ON public.desafios (mesa_id);
CREATE INDEX IF NOT EXISTS relogios_mesa_mesa      ON public.relogios_mesa (mesa_id);
-- mapa
CREATE INDEX IF NOT EXISTS mapas_mesa              ON public.mapas (mesa_id);
CREATE INDEX IF NOT EXISTS tokens_mapa_mapa        ON public.tokens_mapa (mapa_id);
CREATE INDEX IF NOT EXISTS tokens_mapa_ficha       ON public.tokens_mapa (ficha_id);
CREATE INDEX IF NOT EXISTS tokens_mapa_combatente  ON public.tokens_mapa (combatente_id) WHERE combatente_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS desenhos_mapa_mapa      ON public.desenhos_mapa (mapa_id);

-- ─── 2) Políticas: login calculado uma vez por consulta ─────────────────────
-- Reescreve só o texto `auth.uid()` que ainda está solto; o resto de cada
-- política fica idêntico. Rodar de novo não muda nada.
DO $$
DECLARE
  p RECORD;
  solto CONSTANT TEXT := '(?<!SELECT )auth\.uid\(\)';
BEGIN
  FOR p IN
    SELECT tablename, policyname, qual, with_check FROM pg_policies
    WHERE schemaname = 'public' AND (qual ~ solto OR with_check ~ solto)
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I', p.policyname, p.tablename)
      || CASE WHEN p.qual IS NULL THEN '' ELSE ' USING (' || regexp_replace(p.qual, solto, '(SELECT auth.uid())', 'g') || ')' END
      || CASE WHEN p.with_check IS NULL THEN '' ELSE ' WITH CHECK (' || regexp_replace(p.with_check, solto, '(SELECT auth.uid())', 'g') || ')' END;
  END LOOP;
END $$;

-- ─── 3) "Dirijo esta mesa?" perguntado uma vez, não a cada linha ────────────
-- sou_gestor(mesa_id) roda uma vez por linha examinada: para listar 8
-- combatentes o banco a chamava para os combates do site inteiro. A versão em
-- lista devolve as mesas que a pessoa dirige e é calculada uma vez por consulta.
-- A regra é a mesma de sou_gestor(): criador da mesa ou co-mestre.
CREATE OR REPLACE FUNCTION public.mesas_que_dirijo()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT id FROM mesas WHERE criador_id = auth.uid()
  UNION
  SELECT mesa_id FROM membros_mesa WHERE usuario_id = auth.uid() AND role = 'co-mestre';
$$;
REVOKE ALL ON FUNCTION public.mesas_que_dirijo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mesas_que_dirijo() TO authenticated, service_role;

DO $$
DECLARE
  p RECORD;
  um    CONSTANT TEXT := 'sou_gestor\(([a-z_.]+)\)';
  lista CONSTANT TEXT := '(\1 IN (SELECT mesas_que_dirijo()))';
BEGIN
  FOR p IN
    SELECT tablename, policyname, qual, with_check FROM pg_policies
    WHERE schemaname = 'public' AND (qual ~ um OR with_check ~ um)
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I', p.policyname, p.tablename)
      || CASE WHEN p.qual IS NULL THEN '' ELSE ' USING (' || regexp_replace(p.qual, um, lista, 'g') || ')' END
      || CASE WHEN p.with_check IS NULL THEN '' ELSE ' WITH CHECK (' || regexp_replace(p.with_check, um, lista, 'g') || ')' END;
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 4. Linha apagada também avisa a sessão
-- O tempo real só manda o id de uma linha apagada, sem dizer de qual ficha era.
-- Ao apagar um item, habilidade ou classe (ou mover o item para outra ficha ou para
-- o baú), a data da ficha muda, e quem está naquela mesa busca de novo só isso.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.avisar_ficha_da_saida()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE fichas SET updated_at = now() WHERE id = OLD.ficha_id;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.avisar_ficha_da_saida() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['itens_ficha', 'habilidades_ficha', 'classes_ficha'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS avisa_ao_apagar ON public.%I', tabela);
    EXECUTE format('CREATE TRIGGER avisa_ao_apagar AFTER DELETE ON public.%I
      FOR EACH ROW WHEN (OLD.ficha_id IS NOT NULL) EXECUTE FUNCTION public.avisar_ficha_da_saida()', tabela);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS avisa_ao_mover ON public.itens_ficha;
CREATE TRIGGER avisa_ao_mover AFTER UPDATE OF ficha_id ON public.itens_ficha
  FOR EACH ROW WHEN (OLD.ficha_id IS DISTINCT FROM NEW.ficha_id AND OLD.ficha_id IS NOT NULL)
  EXECUTE FUNCTION public.avisar_ficha_da_saida();
