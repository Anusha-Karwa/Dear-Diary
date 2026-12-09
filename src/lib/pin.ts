/**
 * Optional 4-digit PIN for the cycle page. Only a salted SHA-256 hash is stored.
 * This keeps casual eyes out (someone borrowing your phone); it isn't encryption.
 * The page stays unlocked until the app is reloaded or locked again.
 */
let unlocked = false;
export const isUnlocked = () => unlocked;
export const setUnlocked = (v: boolean) => { unlocked = v; };

export async function hashPin(pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(`planner-2027:cycle:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
