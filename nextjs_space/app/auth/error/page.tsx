import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign-in help', robots: { index: false, follow: false } };
const messages: Record<string, string> = {
  DifferentAccount: 'You are already signed in with a different email address. Sign out before switching accounts. Different email identities are not merged.',
  OAuthAccountNotLinked: 'Please sign in using your existing method or an email code first. Accounts are not merged without proof of ownership.',
  EmailOwnershipRequired: 'To protect your existing account, please sign in with an email code or your password. A Microsoft email claim alone cannot link an existing account.',
  EmailRequired: 'Your provider did not supply a usable email address. Please use an email link or code instead.',
  AccessDenied: 'Sign-in was not approved. Please try another sign-in method or contact your account administrator.',
  OAuthCallback: 'Sign-in could not be completed. Please try again or use email instead.',
  OAuthSignin: 'Could not open the sign-in provider. Please use email or try again later.',
  Configuration: 'This sign-in method is awaiting configuration. Please use email instead.',
};
export default async function AuthErrorPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main className="min-h-[80vh] bg-slate-50 px-4 py-16">
    <section className="mx-auto max-w-md rounded-2xl bg-white p-8 text-slate-900 shadow-lg">
      <h1 className="text-2xl font-semibold">Let’s get you signed in</h1>
      <p role="alert" className="mt-4 text-slate-600">{messages[error || ''] || 'Sign-in was cancelled or could not be completed. You can try again or use email.'}</p>
      <Link href="/auth/email?method=code" className="mt-6 block rounded-lg bg-blue-800 px-4 py-3 text-center font-medium text-white">Use an email code</Link>
      <Link href="/?getstarted=1" className="mt-4 block text-center text-blue-800 underline">Back to signup and sign-in</Link>
    </section>
  </main>;
}
