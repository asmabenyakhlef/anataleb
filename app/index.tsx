import { Redirect } from 'expo-router';
import { useSession } from '@/features/auth';
import { useVerification, verificationRoute } from '@/features/auth/useVerification';
import { useMe } from '@/features/profile/useMe';

/** Entry point and guard anchor: sends the student where they belong. */
export default function Index() {
  const status = useSession((s) => s.status);
  const me = useMe();
  const verification = useVerification();

  if (status === 'loading') return null;
  if (status !== 'signedIn' || me === null || verification === null) return <Redirect href="/welcome" />;
  if (me === undefined || verification === undefined) return null;
  return <Redirect href={verificationRoute(verification) ?? '/home'} />;
}
