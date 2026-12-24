// Compatibility boundary for the application's existing authentication setup.
// Feature routes use auth() without changing existing login/session behavior.
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
export const auth = () => getServerSession(authOptions);
