/**
 * What a hosted page may load. A link of the app's own scheme never loads in a
 * page: the app has no screen that takes one.
 */
export function shouldStartLoad(url: string): boolean {
  return !/^understory:/i.test(url);
}
