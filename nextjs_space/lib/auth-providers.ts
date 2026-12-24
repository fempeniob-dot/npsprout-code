import GoogleProvider from 'next-auth/providers/google';
import AppleProvider from 'next-auth/providers/apple';
import AzureADProvider from 'next-auth/providers/azure-ad';
import type { NextAuthOptions } from 'next-auth';
import jwt from 'jsonwebtoken';

export const configuredValue = (value: string | undefined) =>
  !!value?.trim() && !/^(your-|placeholder|example|unset)/i.test(value.trim());

export function googleConfigured() {
  return [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET].every(configuredValue);
}

export function appleConfigured() {
  return [process.env.APPLE_CLIENT_ID, process.env.APPLE_TEAM_ID, process.env.APPLE_KEY_ID, process.env.APPLE_PRIVATE_KEY].every(configuredValue);
}

function microsoftTenant() {
  const issuer = process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER || 'https://login.microsoftonline.com/common/v2.0';
  const match = /^https:\/\/login\.microsoftonline\.com\/(common|organizations|consumers|[a-f0-9-]{36})\/v2\.0\/?$/i.exec(issuer);
  return match?.[1];
}

/** Called for each auth request: Apple's signed client secret never expires in a long-lived process. */
export function buildOAuthProviders(): NextAuthOptions['providers'] {
  const providers: NextAuthOptions['providers'] = [];
  if (googleConfigured()) providers.push(GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
    allowDangerousEmailAccountLinking: true,
  }));
  if (appleConfigured()) {
    try {
      const clientId = process.env.APPLE_CLIENT_ID!.trim();
      const clientSecret = jwt.sign({}, process.env.APPLE_PRIVATE_KEY!.replace(/\\n/g, '\n'), {
        algorithm: 'ES256', keyid: process.env.APPLE_KEY_ID!.trim(),
        issuer: process.env.APPLE_TEAM_ID!.trim(), subject: clientId,
        audience: 'https://appleid.apple.com', expiresIn: '5m',
      });
      providers.push(AppleProvider({
        clientId, clientSecret, allowDangerousEmailAccountLinking: true,
        // Apple's token endpoint does not advertise PKCE. State + nonce protect the round trip.
        checks: ['state', 'nonce'],
        authorization: { params: { scope: 'name email', response_type: 'code', response_mode: 'form_post' } },
        profile: (profile) => ({ id: profile.sub, email: profile.email, name: profile.name || null, image: null }),
      }));
    } catch {
      // Never log signing-key material or provider token responses.
      console.error('[Apple authentication] Invalid signing configuration.');
    }
  }
  if ([process.env.AUTH_MICROSOFT_ENTRA_ID_ID, process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET].every(configuredValue) && microsoftTenant()) {
    providers.push(AzureADProvider({
      id: 'microsoft-entra-id', name: 'Microsoft',
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!.trim(),
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!.trim(),
      tenantId: microsoftTenant(),
      allowDangerousEmailAccountLinking: true,
      checks: ['pkce', 'state'],
      // Use OIDC UserInfo with the v4 provider; don't request Graph photo permissions.
      profile: (profile) => ({ id: profile.sub, email: profile.email, name: profile.name || null, image: null }),
    }));
  }
  return providers;
}
