import { NextAuthOptions } from 'next-auth';
import { decode } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';
import { buildOAuthProviders, googleConfigured } from '@/lib/auth-providers';
import { checkOAuthIdentity } from '@/lib/auth-identity-policy';
import { consumeEmailLoginTicket } from '@/lib/email-auth';
import { isThrottled } from '@/lib/request-throttle';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import { prisma } from '@/lib/db';
import { isPerpetualNewUser, resetPerpetualNewUser } from '@/lib/perpetual-new-user';
import bcrypt from 'bcryptjs';
import { readSwitchToken } from '@/lib/team-switch';
import { isInternalEmail } from '@/lib/internal-access';
import { cookies } from 'next/headers';
import { consumeMemberLogin, MEMBER_LOGIN_COOKIE, refreshMemberLogin } from '@/lib/member-login';

type DbUser = { id: string; email: string; name: string | null; firstName: string | null; role: string; plan: string; onboardingStage: string; signupSource: string | null };

function sessionUser(user: DbUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? user.firstName ?? 'User',
    role: user.role,
    plan: user.plan,
    onboardingStage: user.onboardingStage,
    signupSource: user.signupSource,
  };
}

/** Admin "Sign in as rep" and "Back to my admin account" (see lib/team-switch). Roles are re-checked here. */
async function authorizeSwitch(token: string) {
  const asRep = readSwitchToken(token, 'as_rep');
  if (asRep) {
    const admin = await prisma.user.findUnique({ where: { id: asRep.adm }, select: { role: true } });
    if (admin?.role !== 'admin') return null;
    const rep = await prisma.user.findUnique({ where: { id: asRep.sub } });
    return rep && rep.role === 'fulfillment' ? sessionUser(rep as DbUser) : null;
  }
  const back = readSwitchToken(token, 'back');
  if (back && back.sub === back.adm) {
    const admin = await prisma.user.findUnique({ where: { id: back.sub } });
    return admin && admin.role === 'admin' ? sessionUser(admin as DbUser) : null;
  }
  return null;
}

const isProd = process.env.NODE_ENV === 'production';

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as any,
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        switchToken: { label: 'Switch', type: 'text' },
        memberLoginTicket: { label: 'Member login', type: 'text' },
      },
      async authorize(credentials) {
        if (credentials?.memberLoginTicket) {
          try {
            const jar = await cookies();
            return await consumeMemberLogin(credentials.memberLoginTicket, jar.get(MEMBER_LOGIN_COOKIE)?.value);
          } catch {
            console.error('[member login] Authorization failed');
            return null;
          }
        }
        if (credentials?.switchToken) {
          try {
            return await authorizeSwitch(credentials.switchToken);
          } catch (error) {
            console.error('Auth switch error:', error);
            return null;
          }
        }
        if (!credentials?.email || !credentials?.password) return null;
        try {
          // Per-account brute-force guard (20 attempts / 15 min), shared across app instances.
          if (await isThrottled('login-email', String(credentials.email).trim().toLowerCase(), 20, 15 * 60_000)) return null;
          const user = await prisma.user.findUnique({
            where: { email: String(credentials.email).trim() },
          });
          if (!user || !user.password) return null;
          const isValid = await bcrypt.compare(credentials.password, user.password);
          if (!isValid) return null;
          // Team logins the admin has switched off can no longer sign in.
          if (user.role === 'fulfillment_disabled') return null;
          return sessionUser(user as DbUser);
        } catch (error) {
          console.error('Auth error:', error);
          return null;
        }
      },
    }),
    CredentialsProvider({
      id: 'email-verification', name: 'Email verification',
      credentials: { ticket: { label: 'Verification ticket', type: 'text' } },
      async authorize(credentials) {
        try {
          const jar = await cookies();
          const user = await consumeEmailLoginTicket(credentials?.ticket, jar.get('np_email_browser')?.value);
          return user ? sessionUser(user) : null;
        } catch {
          console.error('[Email authentication] Session verification failed.');
          return null;
        }
      },
    }),
    ...buildOAuthProviders(),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.type !== 'oauth') return true;
      const jar = await cookies();
      // The adapter links OAuth to an already-signed-in user automatically. Never attach a
      // different email identity to that user, even if the provider verifies its own email.
      const all = jar.getAll();
      const prefix = all.some(cookie => cookie.name.startsWith('__Secure-next-auth.session-token')) ? '__Secure-next-auth.session-token' : 'next-auth.session-token';
      const sessionCookie = jar.get(prefix)?.value || all.filter(cookie => cookie.name.startsWith(prefix + '.')).sort((a, b) => Number(a.name.split('.').at(-1)) - Number(b.name.split('.').at(-1))).map(cookie => cookie.value).join('');
      if (sessionCookie) {
        const current = await decode({ token: sessionCookie, secret: process.env.NEXTAUTH_SECRET! }).catch(() => null);
        if (current?.id) {
          const activeUser = await prisma.user.findUnique({ where: { id: String(current.id) }, select: { email: true } });
          if (activeUser && activeUser.email.toLowerCase() !== user.email?.toLowerCase()) return '/auth/error?error=DifferentAccount';
        }
      }
      return checkOAuthIdentity(user, account, profile, { grant: jar.get('np_oauth_email_proof')?.value, browser: jar.get('np_email_browser')?.value });
    },
    async jwt({ token, user, account, isNewUser, trigger, session }: any) {
      if (user) {
        // Perpetual new-user test accounts start from zero on every sign-in.
        if (isPerpetualNewUser(user.email)) {
          try {
            const fresh = await resetPerpetualNewUser(user.id);
            if (fresh) Object.assign(user, fresh);
          } catch (error) {
            console.error('[perpetual new user] reset failed:', error);
          }
        }
        if (isNewUser && account?.type === 'oauth') {
          const oauthUpdate: Record<string, string> = { signupSource: account.provider };
          if (isInternalEmail(user.email)) oauthUpdate.role = 'admin';
          await prisma.user.update({ where: { id: user.id }, data: oauthUpdate });
          user.signupSource = account.provider;
          if (oauthUpdate.role) user.role = oauthUpdate.role;
        }
        token.id = user.id;
        token.impersonation = user.impersonation ?? null;
        // Credentials users carry role/plan on the user object. Google (adapter)
        // users don't, so load them from the database once at sign-in.
        if (user.role && user.plan) {
          token.role = user.role;
          token.plan = user.plan;
          token.onboardingStage = user.onboardingStage;
          token.signupSource = user.signupSource;
        } else {
          try {
            const dbUser = await prisma.user.findUnique({
              where: { id: user.id },
              select: { role: true, plan: true, onboardingStage: true, signupSource: true },
            });
            token.role = dbUser?.role ?? 'user';
            token.plan = dbUser?.plan ?? 'free';
            token.onboardingStage = dbUser?.onboardingStage ?? 'not_started';
            token.signupSource = dbUser?.signupSource ?? account?.provider ?? 'direct';
          } catch (error) {
            console.error('JWT enrich error:', error);
            token.role = 'user';
            token.plan = 'free';
            token.onboardingStage = 'not_started';
            token.signupSource = account?.provider ?? 'direct';
          }
        }
      }
      // Resilience: tokens minted before `plan`/`role` were added to the JWT (or
      // any session missing them) are backfilled from the DB, so a paying user is
      // never silently treated as Free. Only hits the DB when a field is missing,
      // so healthy tokens cost nothing extra.
      if (!user && token.id && (token.plan === undefined || token.role === undefined)) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { role: true, plan: true, onboardingStage: true, signupSource: true },
          });
          if (dbUser) {
            token.role = token.role ?? dbUser.role ?? 'user';
            token.plan = token.plan ?? dbUser.plan ?? 'free';
            token.onboardingStage = token.onboardingStage ?? dbUser.onboardingStage ?? 'not_started';
            token.signupSource = token.signupSource ?? dbUser.signupSource ?? 'direct';
          }
        } catch (error) {
          console.error('JWT backfill error:', error);
        }
      }
      // Settings → Display Name: the sidebar, Home greeting and onboarding read
      // session.user.name, so re-read the saved name instead of keeping the sign-in copy.
      if (trigger === 'update' && session?.refreshName && token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { name: true, firstName: true },
          });
          const fresh = dbUser?.name?.trim() || dbUser?.firstName?.trim();
          if (fresh) token.name = fresh;
        } catch (error) {
          console.error('JWT name refresh error:', error);
        }
      }
      if (trigger === 'update' && session?.restoreFromDb && token.id) {
        // Leaving the admin "view as" preview: the preview never writes the
        // database, so the stored plan/stage is the real one. Re-read it instead
        // of trusting a browser-saved copy that can be missing or stale.
        try {
          const read = () => prisma.user.findUnique({
            where: { id: token.id as string },
            select: { role: true, plan: true, onboardingStage: true },
          });
          // One retry: the shared database pool can be briefly full.
          const dbUser = await read().catch(async () => {
            await new Promise((r) => setTimeout(r, 600));
            return read();
          });
          if (dbUser) {
            token.role = dbUser.role ?? token.role;
            token.plan = dbUser.plan ?? token.plan;
            token.onboardingStage = dbUser.onboardingStage ?? token.onboardingStage;
          }
          token.previewActor = null;
        } catch (error) {
          console.error('JWT restore error:', error);
        }
      } else if (trigger === 'update' && session) {
        if ('previewActor' in session) token.previewActor = session.previewActor ?? null;
        token.plan = session.plan ?? token.plan;
        token.onboardingStage = session.onboardingStage ?? token.onboardingStage;
      }
      if (token.impersonation) {
        try { return await refreshMemberLogin(token); }
        catch { console.error('[member login] Session validation failed'); return {}; }
      }
      return token;
    },
    async session({ session, token }: any) {
      if (!token.id) { session.user = undefined; return session; }
      if (session?.user) {
        session.user.impersonation = token.impersonation ?? null;
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.plan = token.plan as string;
        session.user.onboardingStage = token.onboardingStage as string;
        session.user.signupSource = token.signupSource as string;
        session.user.previewActor = (token.previewActor as string) ?? null;
        // Staff-only tooling (Admin Hub, fulfillment panel, preview/rep-login menu)
        // is gated on an explicit internal allowlist, not just role === 'admin'.
        session.user.internalTools = isInternalEmail(session.user.email);
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch {
        // fall through
      }
      return baseUrl;
    },
  },
  cookies: {
    state: {
      name: 'next-auth.state',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: isProd },
    },
    pkceCodeVerifier: {
      name: 'next-auth.pkce.code_verifier',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: isProd },
    },
  },
  pages: {
    signIn: '/',
    error: '/auth/error',
  },
  logger: {
    error(code) { console.error('[Authentication]', code); },
    warn(code) { console.warn('[Authentication]', code); },
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const isGoogleSignInEnabled = googleConfigured();

export function getAuthOptions(): NextAuthOptions {
  const providers = [...authOptions.providers.filter(provider => provider.type === 'credentials'), ...buildOAuthProviders()];
  const crossSitePost = providers.some(provider => provider.id === 'apple');
  // Apple returns a cross-site POST. Only transient OAuth cookies use SameSite=None;
  // the authentication library's session and CSRF cookie defaults remain unchanged.
  const transientOptions = { httpOnly: true, sameSite: crossSitePost ? 'none' as const : 'lax' as const, path: '/', secure: crossSitePost || isProd };
  return { ...authOptions, providers, cookies: {
    state: { name: 'next-auth.state', options: transientOptions },
    pkceCodeVerifier: { name: 'next-auth.pkce.code_verifier', options: transientOptions },
    nonce: { name: 'next-auth.nonce', options: transientOptions },
  } };
}
