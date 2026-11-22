/** New record ids in the same 24-hex format as the demo data (time prefix keeps them roughly ordered). */
export function newId(now: number = Date.now()): string {
  const time = Math.floor(now / 1000)
    .toString(16)
    .padStart(8, '0')
    .slice(-8);
  let rand = '';
  while (rand.length < 16) rand += Math.floor(Math.random() * 16).toString(16);
  return time + rand;
}
