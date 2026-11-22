import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { BrandTabBar } from '@/components';
import { useData } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { startDemoActivity } from '@/features/feed/demo-activity';

/** Home | Rent | AI (center) | Study | PFE. */
export default function TabsLayout() {
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);

  // A little simulated life: another student posts while you browse (there is no backend).
  useEffect(() => (me ? startDemoActivity(repos, me) : undefined), [repos, me]);

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BrandTabBar {...props} />}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="rent" />
      <Tabs.Screen name="assistant" />
      <Tabs.Screen name="study" />
      <Tabs.Screen name="pfe" />
    </Tabs>
  );
}
