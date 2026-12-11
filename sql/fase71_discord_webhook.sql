-- F71 — rolagens da mesa no canal do Discord (webhook). Só acréscimos.
-- O link do webhook fica numa tabela que só o mestre e o co-mestre leem; quem
-- envia é o banco (pg_net), então o link nunca chega ao navegador dos jogadores.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.webhooks_mesa (
  mesa_id uuid PRIMARY KEY REFERENCES public.mesas(id) ON DELETE CASCADE,
  url text NOT NULL CHECK (url ~ '^https://(ptb\.|canary\.)?discord(app)?\.com/api/webhooks/[0-9]{5,25}/[A-Za-z0-9_-]{20,100}$'),
  ativo boolean NOT NULL DEFAULT true,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.webhooks_mesa ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.webhooks_mesa FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhooks_mesa TO authenticated;

DROP POLICY IF EXISTS webhooks_mesa_gestor ON public.webhooks_mesa;
CREATE POLICY webhooks_mesa_gestor ON public.webhooks_mesa FOR ALL TO authenticated
  USING (public.sou_gestor(mesa_id))
  WITH CHECK (public.sou_gestor(mesa_id));

-- Texto de quem joga vai escapado: nada de negrito, link ou menção forjados.
CREATE OR REPLACE FUNCTION public.discord_escapar(p text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT regexp_replace(coalesce(p, ''), '([\\`*_~|>\[\]()<@#:])', '\\\1', 'g')
$$;

CREATE OR REPLACE FUNCTION public.discord_enviar(p_url text, p_texto text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  PERFORM net.http_post(
    url := p_url,
    body := jsonb_build_object(
      'content', left(p_texto, 1900),
      'username', 'Dado & Pena',
      'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb)
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 3000
  );
END $$;
REVOKE ALL ON FUNCTION public.discord_enviar(text, text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.rolagem_para_discord() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_url text;
  v_nome text;
  v_res text;
BEGIN
  SELECT w.url INTO v_url
    FROM webhooks_mesa w JOIN mesas m ON m.id = w.mesa_id
   WHERE w.mesa_id = NEW.mesa_id AND w.ativo AND NOT coalesce(m.arquivada, false);
  IF v_url IS NULL THEN RETURN NEW; END IF;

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
    || ' → **' || coalesce(v_res, NEW.total::text, '?') || '**');
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- o Discord nunca impede uma rolagem
END $$;
REVOKE ALL ON FUNCTION public.rolagem_para_discord() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS rolagem_para_discord ON public.rolagens;
CREATE TRIGGER rolagem_para_discord AFTER INSERT ON public.rolagens
  FOR EACH ROW EXECUTE FUNCTION public.rolagem_para_discord();

-- Botão "Testar" do painel: manda uma mensagem curta para o canal salvo.
CREATE OR REPLACE FUNCTION public.testar_webhook_mesa(p_mesa_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_url text;
BEGIN
  IF auth.uid() IS NULL OR NOT sou_gestor(p_mesa_id) THEN
    RAISE EXCEPTION 'sem permissão' USING ERRCODE = '42501';
  END IF;
  SELECT url INTO v_url FROM webhooks_mesa WHERE mesa_id = p_mesa_id;
  IF v_url IS NULL THEN RETURN false; END IF;
  PERFORM discord_enviar(v_url, '✅ **Dado & Pena** 🎲');
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.testar_webhook_mesa(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.testar_webhook_mesa(uuid) TO authenticated;
