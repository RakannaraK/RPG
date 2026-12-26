-- ============================================================================
-- Fase 73 — Pontas soltas: retrato da ficha, presença da sessão, espaço de arquivos
-- ----------------------------------------------------------------------------
-- Idempotente e só de acréscimo: não apaga nada. O único dado que muda é
-- `fichas.imagem_url`, preenchido onde está vazio e já existe um retrato na galeria.
-- Rodar ANTES de publicar o site novo (a lista de quem está na sessão depende da parte 1).
-- ============================================================================

-- ─── 1) Quem está na sessão: canal privado, só para membro da mesa ──────────
-- Mesma função da chamada (F65) e do mapa (F72), agora também com "sessao:<id da sessão>".
CREATE OR REPLACE FUNCTION public.posso_entrar_na_chamada(p_topico TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mesa UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;
  -- só um dos três nomes seguido de um uuid; qualquer outra coisa é recusada antes de converter
  IF p_topico IS NULL
     OR p_topico !~ '^(chamada|mapa|sessao):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN FALSE;
  END IF;
  v_mesa := split_part(p_topico, ':', 2)::uuid;
  IF p_topico LIKE 'sessao:%' THEN
    SELECT mesa_id INTO v_mesa FROM sessoes WHERE id = v_mesa;
  END IF;
  RETURN EXISTS (SELECT 1 FROM membros_mesa WHERE mesa_id = v_mesa AND usuario_id = auth.uid())
      OR EXISTS (SELECT 1 FROM mesas WHERE id = v_mesa AND criador_id = auth.uid());
END
$$;
REVOKE EXECUTE ON FUNCTION public.posso_entrar_na_chamada(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.posso_entrar_na_chamada(TEXT) TO authenticated, service_role;

-- ─── 2) O retrato da galeria vira a foto da ficha ───────────────────────────
-- Cabeçalho, cards, painel, bestiário e tokens leem `fichas.imagem_url`, e nada a preenchia.
-- Vale o retrato mais novo; apagou, volta o anterior; sem nenhum, fica sem foto.
CREATE OR REPLACE FUNCTION public.retrato_da_ficha()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  UPDATE fichas f SET imagem_url = r.url
    FROM (SELECT (SELECT url FROM imagens_ficha
                   WHERE ficha_id = coalesce(NEW.ficha_id, OLD.ficha_id) AND tipo = 'retrato'
                   ORDER BY created_at DESC, id DESC LIMIT 1) AS url) r
   WHERE f.id = coalesce(NEW.ficha_id, OLD.ficha_id) AND f.imagem_url IS DISTINCT FROM r.url;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.retrato_da_ficha() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER retrato_entrou AFTER INSERT ON public.imagens_ficha
  FOR EACH ROW WHEN (NEW.tipo = 'retrato') EXECUTE FUNCTION public.retrato_da_ficha();
CREATE OR REPLACE TRIGGER retrato_saiu AFTER DELETE ON public.imagens_ficha
  FOR EACH ROW WHEN (OLD.tipo = 'retrato') EXECUTE FUNCTION public.retrato_da_ficha();

-- quem já tinha enviado um retrato passa a ver a foto
UPDATE public.fichas f SET imagem_url = r.url
  FROM (SELECT DISTINCT ON (ficha_id) ficha_id, url FROM public.imagens_ficha
         WHERE tipo = 'retrato' ORDER BY ficha_id, created_at DESC, id DESC) r
 WHERE r.ficha_id = f.id AND f.imagem_url IS NULL;

-- ─── 3) Meus arquivos: quanto uso e o que não aparece em lugar nenhum ───────
-- Só LISTA; quem apaga é a pessoa (botão de Preferências, ou ao excluir uma imagem da
-- galeria, quando vem `p_caminho`), e o Storage só a deixa apagar a própria pasta. Um arquivo conta como "em uso" se o caminho dele
-- aparece em qualquer coluna de qualquer tabela, inclusive nas criadas depois desta fase.
-- ponytail: lê o banco inteiro a cada clique; se passar dos 8 s do Supabase, a tela
-- avisa e nada é apagado. Aí vale guardar as referências numa tabela própria.
CREATE OR REPLACE FUNCTION public.meus_arquivos(p_caminho TEXT DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_pasta TEXT := auth.uid()::text || '/';
  v_nomes TEXT[]; v_usados TEXT[] := '{}'; v_achados TEXT[];
  t TEXT;
BEGIN
  IF v_pasta IS NULL THEN RAISE EXCEPTION 'Não autenticado.'; END IF;
  -- uma conferência por vez no site todo: em laço, isto pesaria para os outros
  IF NOT pg_try_advisory_xact_lock(hashtext('meus_arquivos')) THEN
    RAISE EXCEPTION 'Muitas ações seguidas. Espere um instante e tente de novo.' USING ERRCODE = 'check_violation';
  END IF;

  -- candidatos: o arquivo pedido, ou todos os enviados há mais de um dia (o de hoje pode
  -- estar num formulário aberto); e só de nome simples (o endereço de um nome com acento é escrito de outro jeito)
  SELECT coalesce(array_agg(name), '{}') INTO v_nomes FROM storage.objects
   WHERE bucket_id = 'fichas-imagens' AND name LIKE v_pasta || '%'
     AND name ~ '^[A-Za-z0-9./_-]+$' AND name NOT LIKE '%.mini.webp'
     AND (name = p_caminho OR (p_caminho IS NULL AND created_at < now() - interval '1 day'));

  IF v_nomes <> '{}' THEN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'rolagens' LOOP
      EXECUTE format('SELECT array_agg(n) FROM unnest($1) n
                       WHERE EXISTS (SELECT 1 FROM (SELECT x::text AS linha FROM public.%I x) y
                                      WHERE strpos(linha, $2) > 0 AND strpos(linha, n) > 0)', t)
         INTO v_achados USING v_nomes, v_pasta;
      v_usados := v_usados || coalesce(v_achados, '{}');
    END LOOP;
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'total', coalesce(sum(tamanho), 0),
      'arquivos', count(*),
      'sem_uso', coalesce(jsonb_agg(name) FILTER (WHERE solto), '[]'::jsonb),
      'sem_uso_total', coalesce(sum(tamanho) FILTER (WHERE solto), 0))
    FROM (
      SELECT o.name, coalesce((o.metadata->>'size')::bigint, 0) AS tamanho,
             -- a miniatura da cena segue a imagem dela
             regexp_replace(o.name, '\.mini\.webp$', '') = ANY (v_nomes)
               AND regexp_replace(o.name, '\.mini\.webp$', '') <> ALL (v_usados) AS solto
        FROM storage.objects o
       WHERE o.bucket_id = 'fichas-imagens' AND o.name LIKE v_pasta || '%'
    ) meus);
END $$;
REVOKE ALL ON FUNCTION public.meus_arquivos(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meus_arquivos(TEXT) TO authenticated, service_role;
