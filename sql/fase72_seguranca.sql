-- ============================================================================
-- Fase 72 — Segurança: escrita em sistema alheio, abuso de volume e avisos
-- ----------------------------------------------------------------------------
-- Pode rodar mais de uma vez. Não apaga nem altera nenhum dado existente.
-- ============================================================================

-- ─── 1) importar_sistema: só grava dentro do sistema que está criando ───────
-- Antes, a função (que passa por cima do RLS) aceitava linhas com o sistema_id de
-- OUTRA mesa: um jogador conseguia pôr regras no sistema do mestre dele.
CREATE OR REPLACE FUNCTION public.importar_sistema(p_mesa_id uuid, p_payload jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_sid UUID := (p_payload->'sistema'->>'id')::uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT sou_gestor(p_mesa_id) THEN
    RAISE EXCEPTION 'Sem permissão para importar nesta mesa.';
  END IF;
  IF v_sid IS NULL THEN
    RAISE EXCEPTION 'Payload inválido: sistema.id ausente.';
  END IF;
  IF octet_length(p_payload::text) > 3000000 THEN
    RAISE EXCEPTION 'Sistema grande demais para importar (máximo 3 MB).';
  END IF;
  IF EXISTS (SELECT 1 FROM sistemas WHERE mesa_id = p_mesa_id) THEN
    RAISE EXCEPTION 'Esta mesa já tem um sistema. Remova-o antes de importar.';
  END IF;
  -- toda linha que diz de que sistema é tem de dizer que é deste
  IF EXISTS (
    SELECT 1
      FROM unnest(ARRAY['atributos','linhas_poder','pools','categorias_item','classes','racas','pericias',
                        'habilidades','poderes','propriedades_item','recompensas_nivel']) AS c(nome),
           LATERAL jsonb_array_elements(COALESCE(p_payload->c.nome, '[]'::jsonb)) AS e
     WHERE (e->>'sistema_id')::uuid IS DISTINCT FROM v_sid
  ) THEN
    RAISE EXCEPTION 'Payload inválido: há linhas de outro sistema.';
  END IF;

  INSERT INTO sistemas (id, mesa_id, criador_id, nome, descricao, config_layout)
  VALUES (
    v_sid, p_mesa_id, auth.uid(),
    COALESCE(p_payload->'sistema'->>'nome', ''),
    p_payload->'sistema'->>'descricao',
    COALESCE(p_payload->'sistema'->'config_layout', '{}'::jsonb)
  );

  -- Ordem de inserção respeita as dependências (pais antes de filhos).
  INSERT INTO atributos         SELECT * FROM jsonb_populate_recordset(NULL::atributos,         COALESCE(p_payload->'atributos','[]'::jsonb));
  INSERT INTO linhas_poder      SELECT * FROM jsonb_populate_recordset(NULL::linhas_poder,      COALESCE(p_payload->'linhas_poder','[]'::jsonb));
  INSERT INTO pools             SELECT * FROM jsonb_populate_recordset(NULL::pools,             COALESCE(p_payload->'pools','[]'::jsonb));
  INSERT INTO categorias_item   SELECT * FROM jsonb_populate_recordset(NULL::categorias_item,   COALESCE(p_payload->'categorias_item','[]'::jsonb));
  INSERT INTO classes           SELECT * FROM jsonb_populate_recordset(NULL::classes,           COALESCE(p_payload->'classes','[]'::jsonb));
  INSERT INTO racas             SELECT * FROM jsonb_populate_recordset(NULL::racas,             COALESCE(p_payload->'racas','[]'::jsonb));
  INSERT INTO pericias          SELECT * FROM jsonb_populate_recordset(NULL::pericias,          COALESCE(p_payload->'pericias','[]'::jsonb));
  INSERT INTO habilidades       SELECT * FROM jsonb_populate_recordset(NULL::habilidades,       COALESCE(p_payload->'habilidades','[]'::jsonb));
  INSERT INTO poderes           SELECT * FROM jsonb_populate_recordset(NULL::poderes,           COALESCE(p_payload->'poderes','[]'::jsonb));
  INSERT INTO propriedades_item SELECT * FROM jsonb_populate_recordset(NULL::propriedades_item, COALESCE(p_payload->'propriedades_item','[]'::jsonb));

  -- recompensas e modificadores apontam para raça, classe e habilidade: têm de ser daqui
  IF EXISTS (
    SELECT 1
      FROM unnest(ARRAY['recompensas_nivel','modificadores']) AS c(nome),
           LATERAL jsonb_array_elements(COALESCE(p_payload->c.nome, '[]'::jsonb)) AS e
     WHERE (e->>'raca_id' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM racas x WHERE x.id = (e->>'raca_id')::uuid AND x.sistema_id = v_sid))
        OR (e->>'classe_id' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM classes x WHERE x.id = (e->>'classe_id')::uuid AND x.sistema_id = v_sid))
        OR (e->>'habilidade_id' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM habilidades x WHERE x.id = (e->>'habilidade_id')::uuid AND x.sistema_id = v_sid))
        OR (e->>'escopo_item_id' IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Payload inválido: há regras ligadas a outro sistema.';
  END IF;
  INSERT INTO recompensas_nivel SELECT * FROM jsonb_populate_recordset(NULL::recompensas_nivel, COALESCE(p_payload->'recompensas_nivel','[]'::jsonb));
  INSERT INTO modificadores     SELECT * FROM jsonb_populate_recordset(NULL::modificadores,     COALESCE(p_payload->'modificadores','[]'::jsonb));

  UPDATE mesas SET sistema_id = v_sid WHERE id = p_mesa_id;

  RETURN v_sid;
END $$;
REVOKE ALL ON FUNCTION public.importar_sistema(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.importar_sistema(uuid, jsonb) TO authenticated, service_role;

-- ─── 2) Teto de tamanho por linha ───────────────────────────────────────────
-- Sem ele, 100 gravações de 5 MB enchiam os 500 MB do plano e o site inteiro
-- virava só leitura. O maior registro real hoje tem menos de 3 KB.
CREATE OR REPLACE FUNCTION public.limitar_tamanho()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  -- ROW(NEW.*) é uma cópia de propósito: medir o próprio NEW desmancha as colunas
  -- grandes guardadas à parte, e cada mudança de vida regravaria as notas inteiras.
  IF pg_column_size(ROW(NEW.*)) > TG_ARGV[0]::int THEN
    RAISE EXCEPTION 'Conteúdo grande demais para salvar.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t TEXT; v_max INT;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    v_max := CASE
      WHEN t IN ('publicacoes', 'sistemas', 'mapas') THEN 1500000 -- a névoa da cena acumula traços
      WHEN t IN ('mesas', 'notas_mesa') THEN 500000
      WHEN t IN ('rolagens', 'minigames_resultados') THEN 65536
      ELSE 262144
    END;
    EXECUTE format('CREATE OR REPLACE TRIGGER limitar_tamanho BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.limitar_tamanho(%s)', t, v_max);
  END LOOP;
END $$;

-- ─── 3) Ritmo: quantas linhas por minuto, e a hora é a do servidor ──────────
-- Argumentos: coluna que agrupa, limite, janela, se conta só as do próprio autor.
-- ponytail: conta na própria tabela; vários pedidos ao mesmo tempo podem passar um pouco do teto.
CREATE OR REPLACE FUNCTION public.limitar_ritmo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_n INT;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF; -- manutenção pelo painel
  NEW.created_at := now();                       -- ninguém data uma rolagem de 2099
  EXECUTE format('SELECT count(*) FROM %I WHERE %I = $1 AND created_at > now() - $2::interval%s',
                 TG_TABLE_NAME, TG_ARGV[0],
                 CASE WHEN TG_NARGS > 3 THEN format(' AND %I = auth.uid()', TG_ARGV[3]) ELSE '' END)
     INTO v_n USING (to_jsonb(NEW) ->> TG_ARGV[0])::uuid, TG_ARGV[2];
  IF v_n >= TG_ARGV[1]::int THEN
    RAISE EXCEPTION 'Muitas ações seguidas. Espere um instante e tente de novo.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.limitar_ritmo() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.rolagens
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mesa_id', '150', '1 minute', 'autor_id');
CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.mensagens_mesa
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mesa_id', '60', '1 minute', 'autor_id');
CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.desenhos_mapa
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mapa_id', '150', '1 minute', 'autor_id');
CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.minigames_resultados
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mesa_id', '60', '1 minute', 'usuario_id');
-- Os tetos contam as linhas que existem: quem pudesse apagar a própria rolagem
-- zerava a conta e voltava a disparar. O site nunca apaga rolagem uma a uma;
-- apagar a mesa continua levando as dela.
REVOKE DELETE ON public.rolagens FROM authenticated, anon;
-- X-Card e limites são anônimos de propósito: o teto é da mesa, não da pessoa
CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.xcard_mesa
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mesa_id', '10', '1 minute');
CREATE OR REPLACE TRIGGER limitar_ritmo BEFORE INSERT ON public.limites_mesa
  FOR EACH ROW EXECUTE FUNCTION public.limitar_ritmo('mesa_id', '40', '1 minute');

-- ─── 4) Discord: no máximo 25 envios por minuto por mesa ────────────────────
-- O Discord aceita cerca de 30; passando disso ele bloqueia o endereço do projeto
-- inteiro e as outras mesas param de receber. A rolagem continua valendo no site.
CREATE OR REPLACE FUNCTION public.rolagem_para_discord()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_url text;
  v_nome text;
  v_res text;
BEGIN
  SELECT w.url INTO v_url
    FROM webhooks_mesa w JOIN mesas m ON m.id = w.mesa_id
   WHERE w.mesa_id = NEW.mesa_id AND w.ativo AND NOT coalesce(m.arquivada, false);
  IF v_url IS NULL THEN RETURN NEW; END IF;
  IF (SELECT count(*) FROM rolagens WHERE mesa_id = NEW.mesa_id AND created_at > now() - interval '1 minute') > 25 THEN
    RETURN NEW;
  END IF;

  -- o nome vem do banco (apelido na mesa ou usuário), não do que o navegador mandou
  SELECT coalesce(nullif(mm.apelido, ''), p.username) INTO v_nome
    FROM membros_mesa mm LEFT JOIN profiles p ON p.id = mm.usuario_id
   WHERE mm.mesa_id = NEW.mesa_id AND mm.usuario_id = NEW.autor_id;

  v_res := CASE
    WHEN NEW.modo = 'sucessos' THEN (NEW.resultado_estruturado->>'sucessos') || ' ✓'
    WHEN NEW.modo = 'roll_under' THEN (NEW.resultado_estruturado->>'valor') || ' / ' || (NEW.resultado_estruturado->>'alvo')
    ELSE NEW.total::text
  END;

  PERFORM discord_enviar(v_url,
    '🎲 **' || discord_escapar(left(coalesce(v_nome, '?'), 40)) || '** '
    || discord_escapar(left(NEW.notacao, 60))
    || coalesce(' · ' || discord_escapar(left(nullif(NEW.rotulo, ''), 80)), '')
    || ' → **' || coalesce(discord_escapar(left(v_res, 40)), NEW.total::text, '?') || '**'
    -- mesmo selo do site: só o que foi sorteado pelo servidor
    || CASE WHEN NEW.verificada THEN ' ☑️' ELSE '' END);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- o Discord nunca impede uma rolagem
END $$;

-- ─── 5) Canal privado do mapa: só membro da mesa ouve e envia ───────────────
-- Mesma função da chamada (F65), agora aceitando também "mapa:<id da mesa>".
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
  -- só "chamada:" ou "mapa:" seguido de um uuid; qualquer outra coisa é recusada antes de converter
  IF p_topico IS NULL
     OR p_topico !~ '^(chamada|mapa):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN FALSE;
  END IF;
  v_mesa := split_part(p_topico, ':', 2)::uuid;
  RETURN EXISTS (SELECT 1 FROM membros_mesa WHERE mesa_id = v_mesa AND usuario_id = auth.uid())
      OR EXISTS (SELECT 1 FROM mesas WHERE id = v_mesa AND criador_id = auth.uid());
END
$$;

-- ─── 6) Armazenamento: 100 MB e 600 arquivos por pessoa ─────────────────────
-- O plano grátis tem 1 GB para o site todo; sem cota, uma conta enchia sozinha.
-- Para mudar a cota, troque os números na política abaixo.
CREATE OR REPLACE FUNCTION public.cabe_no_meu_espaco(p_max_bytes bigint, p_max_arquivos int)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL
     AND coalesce(sum((o.metadata->>'size')::bigint), 0) < p_max_bytes
     AND count(*) < p_max_arquivos
    FROM storage.objects o
   WHERE o.bucket_id = 'fichas-imagens' AND o.name LIKE auth.uid()::text || '/%';
$$;
REVOKE ALL ON FUNCTION public.cabe_no_meu_espaco(bigint, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cabe_no_meu_espaco(bigint, int) TO authenticated, service_role;

ALTER POLICY "upload próprio" ON storage.objects
  WITH CHECK (
    bucket_id = 'fichas-imagens'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (SELECT public.cabe_no_meu_espaco(104857600, 600))
  );

-- ─── 7) Comunidade: curtidas, denúncias e data não são de quem publica ──────
CREATE OR REPLACE FUNCTION public.proteger_publicacao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- As contagens são atualizadas pelos gatilhos abaixo, que marcam a transação
  -- com `app.contagem`. Sem isto, esta proteção desfazia a própria contagem.
  IF current_setting('app.contagem', true) = '1' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR sou_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.curtidas   := 0;
    NEW.denuncias  := 0;
    NEW.oculta     := false;
    NEW.created_at := now();
    IF (SELECT count(*) FROM publicacoes WHERE autor_id = auth.uid() AND created_at > now() - interval '1 day') >= 20 THEN
      RAISE EXCEPTION 'Você já publicou bastante hoje. Tente de novo amanhã.' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    NEW.curtidas   := OLD.curtidas;
    NEW.denuncias  := OLD.denuncias;
    NEW.oculta     := OLD.oculta;
    NEW.autor_id   := OLD.autor_id;
    NEW.tipo       := OLD.tipo;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER publicacoes_proteger BEFORE INSERT OR UPDATE ON public.publicacoes
  FOR EACH ROW EXECUTE FUNCTION public.proteger_publicacao();

-- ─── 8) Forma ativa tem de ser forma da própria ficha ───────────────────────
-- Antes dava para apontar para a ficha privada do mestre e ver a vida dela no overlay.
CREATE OR REPLACE FUNCTION public.forma_e_da_ficha()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.forma_ativa_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM fichas WHERE id = NEW.forma_ativa_id AND forma_de_id = NEW.id) THEN
    RAISE EXCEPTION 'Essa forma não é desta ficha.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.forma_e_da_ficha() FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE TRIGGER forma_e_da_ficha BEFORE INSERT OR UPDATE OF forma_ativa_id ON public.fichas
  FOR EACH ROW EXECUTE FUNCTION public.forma_e_da_ficha();

-- ─── 9) Quem foi expulso não volta com o mesmo convite ──────────────────────
CREATE OR REPLACE FUNCTION public.expulsar_membro(p_mesa_id uuid, p_usuario_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_sou_dono BOOLEAN; v_sou_comestre BOOLEAN; v_alvo_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado.'; END IF;
  v_sou_dono := EXISTS (SELECT 1 FROM mesas WHERE id = p_mesa_id AND criador_id = auth.uid());
  v_sou_comestre := EXISTS (SELECT 1 FROM membros_mesa WHERE mesa_id = p_mesa_id AND usuario_id = auth.uid() AND role = 'co-mestre');
  SELECT role INTO v_alvo_role FROM membros_mesa WHERE mesa_id = p_mesa_id AND usuario_id = p_usuario_id;
  IF NOT (v_sou_dono OR v_sou_comestre) THEN RAISE EXCEPTION 'Sem permissão para expulsar.'; END IF;
  IF p_usuario_id = auth.uid() THEN RAISE EXCEPTION 'Use sair da mesa.'; END IF;
  IF v_alvo_role IS NULL THEN RAISE EXCEPTION 'Essa pessoa não é membro da mesa.'; END IF;
  IF v_alvo_role = 'mestre' THEN RAISE EXCEPTION 'Não é possível expulsar o dono da mesa.'; END IF;
  IF v_sou_comestre AND NOT v_sou_dono AND v_alvo_role = 'co-mestre' THEN
    RAISE EXCEPTION 'Co-mestre não pode expulsar outro co-mestre.'; END IF;
  DELETE FROM membros_mesa WHERE mesa_id = p_mesa_id AND usuario_id = p_usuario_id;
  UPDATE mesas SET codigo_convite = left(replace(gen_random_uuid()::text, '-', ''), 12) WHERE id = p_mesa_id;
  INSERT INTO notificacoes (usuario_id, tipo, titulo, corpo, link)
  VALUES (p_usuario_id, 'removido_mesa', 'Você foi removido de uma mesa',
          (SELECT 'Mesa: ' || nome FROM mesas WHERE id = p_mesa_id), '/dashboard');
END; $$;

-- ─── 10) Pedir vaga em laço não enche o sininho do mestre ───────────────────
CREATE OR REPLACE FUNCTION public.pedir_vaga(p_mesa_id uuid, p_mensagem text DEFAULT NULL::text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid(); v_nome text; v_mesa text; v_link text := '/mesa/' || p_mesa_id || '?aba=Membros';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'É preciso estar logado.'; END IF;
  IF coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Crie uma conta para pedir vaga em outra mesa.';
  END IF;
  SELECT m.nome INTO v_mesa FROM anuncios_mesa a JOIN mesas m ON m.id = a.mesa_id
   WHERE a.mesa_id = p_mesa_id AND a.ativo AND a.vagas > 0 AND m.arquivada IS NOT TRUE;
  IF v_mesa IS NULL THEN RAISE EXCEPTION 'Esta mesa não está procurando jogadores agora.'; END IF;
  IF EXISTS (SELECT 1 FROM membros_mesa WHERE mesa_id = p_mesa_id AND usuario_id = v_uid) THEN
    RAISE EXCEPTION 'Você já está nesta mesa.';
  END IF;
  SELECT coalesce(username, 'Jogador') INTO v_nome FROM profiles WHERE id = v_uid;
  BEGIN
    INSERT INTO pedidos_mesa (mesa_id, usuario_id, nome, mensagem)
    VALUES (p_mesa_id, v_uid, coalesce(v_nome, 'Jogador'), nullif(left(btrim(coalesce(p_mensagem, '')), 500), ''));
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Você já pediu vaga nesta mesa.';
  END;
  -- avisa quem gere (dono e co-mestres); o pedido fica na aba Membros mesmo sem aviso novo
  INSERT INTO notificacoes (usuario_id, tipo, titulo, corpo, link)
  SELECT g.usuario_id, 'pedido_vaga', 'Pedido de vaga', coalesce(v_nome, 'Alguém') || ' quer jogar em ' || v_mesa, v_link
    FROM (SELECT criador_id AS usuario_id FROM mesas WHERE id = p_mesa_id
          UNION SELECT usuario_id FROM membros_mesa WHERE mesa_id = p_mesa_id AND role = 'co-mestre') g
   WHERE NOT EXISTS (SELECT 1 FROM notificacoes n
                      WHERE n.usuario_id = g.usuario_id AND n.tipo = 'pedido_vaga' AND n.link = v_link
                        AND n.corpo = coalesce(v_nome, 'Alguém') || ' quer jogar em ' || v_mesa
                        AND n.created_at > now() - interval '1 day')
     AND (SELECT count(*) FROM notificacoes n
           WHERE n.usuario_id = g.usuario_id AND n.tipo = 'pedido_vaga' AND n.link = v_link
             AND n.created_at > now() - interval '1 hour') < 20;
END $$;
