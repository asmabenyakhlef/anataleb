import { useEffect, useState } from 'react';
import { useData, useDataVersion } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { usePrefs } from '@/lib/prefs';
import { isShown } from './kinds';

/** Unread notifications (respecting the Settings toggles) and unread messages, for header badges. */
export function useBadges() {
  const { repos } = useData();
  const version = useDataVersion();
  const prefs = usePrefs((s) => s.notifications);
  const studentId = useSession((s) => s.session?.studentId);
  const [badges, setBadges] = useState({ notifications: 0, messages: 0 });

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    void (async () => {
      const [page, messages] = await Promise.all([
        repos.notifications.list(studentId, { limit: 200 }),
        repos.chat.unreadTotal(studentId),
      ]);
      const notifications = page.items.filter((n) => !n.readAt && isShown(n.kind, prefs)).length;
      if (alive) setBadges({ notifications, messages });
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [repos, studentId, version, prefs]);

  return badges;
}
