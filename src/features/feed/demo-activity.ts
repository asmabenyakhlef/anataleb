/**
 * Simulated activity for the backend-less demo: other students react to your posts and messages,
 * and someone posts free food while you browse. Everything goes through the repositories, so it
 * creates the same notifications a real backend would.
 */
import { type Repositories } from '@/data/repositories/types';
import { type City } from '@/data/reference/tunisia';

const COMMENTS = ['🔥🔥', 'Merci!', 'باهي برشا 👌', 'Super idée', 'نحب نجي معاك 🙏', 'Still available?'];
const REPLIES = [
  'عسلامة! باهي 👍',
  'Ok, see you there!',
  'Parfait, on se voit là-bas.',
  'باهي، نستناك قدام الفاك.',
  'Thanks a lot 🙏',
];

const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

/** Ids of a few verified students other than `me`, taken from recent posts. */
async function someStudents(repos: Repositories, me: string, n: number): Promise<string[]> {
  const page = await repos.posts.list({ limit: 60 });
  const ids = [...new Set(page.items.map((p) => p.author.id))].filter((id) => id !== me);
  return ids.sort(() => Math.random() - 0.5).slice(0, n);
}

/** After you publish: two likes and a comment from classmates within a few seconds. */
export function reactToNewPost(repos: Repositories, me: string, postId: string) {
  setTimeout(() => {
    void (async () => {
      const [a, b] = await someStudents(repos, me, 2);
      if (a) await repos.posts.toggleLike(postId, a);
      if (b) await repos.posts.toggleLike(postId, b);
      if (a) await repos.posts.addComment(postId, a, pick(COMMENTS));
    })().catch(() => undefined);
  }, 4000);
}

/** After you send a message: the other student answers. */
export function replyToMessage(repos: Repositories, conversationId: string, otherId: string) {
  setTimeout(() => {
    void repos.chat.send(conversationId, otherId, pick(REPLIES)).catch(() => undefined);
  }, 3500);
}

/** Once per session, ~40 s after opening the app: a classmate posts free food (feeds the "New posts" pill). */
export function startDemoActivity(repos: Repositories, me: string): () => void {
  const timer = setTimeout(() => {
    void (async () => {
      const [author] = await someStudents(repos, me, 1);
      const student = author ? await repos.students.getById(author) : null;
      if (!student) return;
      const until = new Date(Date.now() + 3 * 3_600_000).toISOString();
      await repos.posts.create(student.id, {
        type: 'food',
        title: 'Couscous زايد، 4 portions 🍲',
        body: 'Cooked too much again, come grab a plate. Bring a box!',
        city: student.city as City,
        details: {
          kind: 'giveaway',
          dish: 'Couscous',
          portions: 4,
          pickup: { city: student.city as City },
          availableUntil: until,
          dietary: [],
          status: 'available',
          claimedBy: null,
        },
      });
    })().catch(() => undefined);
  }, 40_000);
  return () => clearTimeout(timer);
}
