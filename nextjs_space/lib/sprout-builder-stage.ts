/** Only these published environments are approved; development retains its stage flag. */
export const SPROUT_BUILDER_HOST = 'npc-marketing-webbuilder.abacusai.app';
export const SPROUT_BUILDER_HOSTS: ReadonlySet<string> = new Set([
  SPROUT_BUILDER_HOST,
  'beta.npsprout.com',
  'npsprout.com',
]);

export function sproutBuilderStageEnabled(requestHeaders?: Pick<Headers, 'get'>) {
  if (process.env.NODE_ENV !== 'production') return process.env.NEXT_PUBLIC_STAGE === 'true';
  // Resolve per request, never from build-time env or a client-controlled UI flag.
  const host = requestHeaders?.get('x-forwarded-host') || requestHeaders?.get('host');
  return !!host && SPROUT_BUILDER_HOSTS.has(host.toLowerCase());
}
