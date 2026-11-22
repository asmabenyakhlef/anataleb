import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';
import { useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';

/** Post actions shared by every card and detail screen. All writes go through the repositories. */
export function usePostActions() {
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);

  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch {
      toast.show(t('states.generic'), 'error');
    }
  };

  return {
    me,
    like: (p: Post) =>
      guard(async () => {
        if (!me) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        await repos.posts.toggleLike(p.id, me);
      }),
    save: (p: Post) =>
      guard(async () => {
        if (!me) return;
        const next = await repos.posts.toggleSave(p.id, me);
        toast.show(next.savedByMe ? t('post.savedToast') : t('post.unsavedToast'), 'success');
      }),
    share: (p: Post) =>
      guard(async () => {
        await Share.share({ message: t('post.shareText', { title: p.title }) });
      }),
    claim: (p: Post) =>
      guard(async () => {
        if (!me) return;
        const res = await repos.posts.claim(p.id, me);
        if (res.ok) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          toast.show(t('post.claimedToast', { name: p.author.displayName }), 'success');
        } else {
          toast.show(t(`post.claimErrors.${res.reason}`), 'error');
        }
      }),
    leave: (p: Post) =>
      guard(async () => {
        if (!me) return;
        await repos.posts.leave(p.id, me);
        toast.show(t('post.leftToast'), 'info');
      }),
    message: (authorId: string, postId?: string) =>
      guard(async () => {
        if (!me || authorId === me) return;
        const conv = await repos.chat.getOrCreateDirect(me, authorId, postId);
        router.push(`/messages/${conv.id}`);
      }),
    hide: (p: Post) =>
      guard(async () => {
        if (!me) return;
        await repos.posts.hide(p.id, me);
        toast.show(t('post.hiddenToast'), 'info');
      }),
    block: (authorId: string, name: string) =>
      guard(async () => {
        if (!me || authorId === me) return;
        await repos.students.block(me, authorId);
        toast.show(t('post.blockedToast', { name }), 'info');
      }),
  };
}
