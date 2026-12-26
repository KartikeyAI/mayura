/** Restrict Vite module paths to the same portable segments as our Markdown filenames. */
export function checkedSlug(slug: string): string {
  if (!slug.split('/').every(segment => /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/u.test(segment))) {
    throw new Error('Invalid Markdown module path');
  }
  return slug;
}

/** Vite needs literal import targets to discover lazy chunks at build time. */
export function pageLoader(kind: 'doc' | 'article', slug: string): string {
  const path = checkedSlug(slug);
  const prefix = kind === 'doc' ? 'virtual:mayura-doc/' : 'virtual:mayura-article/';
  const literal = (value: string) => JSON.stringify(value).replaceAll('<', '\\u003c');
  return `  [${literal(path)}]: () => import(${literal(prefix + path)}),`;
}
