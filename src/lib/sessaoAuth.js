/**
 * BD-01 — voltar para a aba dispara `SIGNED_IN` com um objeto de sessão novo.
 * Para a mesma pessoa, fica o objeto antigo: assim os efeitos que dependem de
 * `session` não recarregam a página inteira. `USER_UPDATED`, troca de e-mail e
 * convidado que virou conta passam sempre.
 */
export function escolherSessao(anterior, evento, nova) {
  const mesma = evento !== 'USER_UPDATED' && anterior?.user && nova?.user
    && anterior.user.id === nova.user.id
    && anterior.user.email === nova.user.email
    && anterior.user.is_anonymous === nova.user.is_anonymous
  return mesma ? anterior : nova
}
