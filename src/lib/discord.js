// Mesma regra do CHECK de webhooks_mesa (sql/fase71_discord_webhook.sql).
const WEBHOOK = /^https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\/[0-9]{5,25}\/[A-Za-z0-9_-]{20,100}$/

export function webhookDiscordValido(url) {
  return typeof url === 'string' && WEBHOOK.test(url)
}
