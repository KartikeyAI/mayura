// Markdown to HTML for the docs pages, at build time. Code is highlighted here with Shiki, so no highlighter ships to
// the browser. Links between docs pages become site routes, and headings get the same anchors GitHub gives them (the
// anchors scripts/docs-check.mjs verifies), so a `page.md#section` link works in the repository and on the site.
import { dirname, relative, resolve, sep } from 'node:path';
import { Marked, type Tokens } from 'marked';
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
import { createHighlighter, type Highlighter } from 'shiki';

export interface Heading { id: string; depth: 2 | 3; html: string; text: string }
export interface RenderedPage { html: string; headings: Heading[] }

const languages = ['ts', 'tsx', 'js', 'css', 'bash', 'json', 'yaml', 'toml', 'ini', 'dockerfile', 'markdown'];
const plain = new Set(['', 'text', 'txt', 'plaintext']);
let highlighter: Promise<Highlighter> | undefined;

export function getHighlighter(): Promise<Highlighter> {
  highlighter ??= createHighlighter({ themes: ['github-light', 'github-dark'], langs: languages });
  return highlighter;
}

/** Highlighted code as HTML. Colors are CSS variables (--shiki-light, --shiki-dark) that the theme switches between. */
export function highlight(shiki: Highlighter, code: string, language: string): string {
  const lang = plain.has(language) || !shiki.getLoadedLanguages().includes(language) ? 'text' : language;
  return shiki.codeToHtml(code.replace(/\n$/u, ''), {
    lang, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false,
  });
}

/** A code block with a language label and a copy button (the button is wired up in the browser). */
export function codeBlock(shiki: Highlighter, code: string, language: string): string {
  const label = plain.has(language) ? '' : `<span class="code-lang">${escapeHtml(language)}</span>`;
  return `<div class="code-block">${label}<button type="button" class="code-copy" data-copy aria-label="Copy code">Copy</button>`
    + `${highlight(shiki, code, language)}</div>`;
}

/** GitHub's heading anchors, numbered on repeats; the same rules as scripts/docs-check.mjs. */
export function slugger(): (heading: string) => string {
  const seen = new Map<string, number>();
  return heading => {
    const base = heading.replace(/`/gu, '').replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1').trim().toLowerCase()
      .replace(/[^\p{Letter}\p{Number}\s_-]/gu, '').replace(/\s/gu, '-');
    const count = seen.get(base) ?? 0; seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  };
}

/** The route of a docs page: docs/README.md is `docs/`, docs/concepts/agent.md is `docs/concepts/agent/`. */
export function pageRoute(slug: string): string {
  return slug === 'README' ? 'docs/' : `docs/${slug}/`;
}

export const docsRoot = resolve(import.meta.dirname, '..', '..', 'docs');
export const contentRoot = resolve(import.meta.dirname, '..', 'content');

/**
 * The route of a Markdown file the site publishes: a docs page, or an article under site/content
 * (site/content/guides/support-agent.md is `guides/support-agent/`). Anything else has no route.
 */
export function routeOf(path: string): string | undefined {
  const inside = (root: string) => path.startsWith(root + sep) && path.endsWith('.md') ? relative(root, path).split(sep).join('/').slice(0, -3) : undefined;
  const doc = inside(docsRoot); if (doc !== undefined) return pageRoute(doc);
  const article = inside(contentRoot); if (article !== undefined) return `${article}/`;
  return undefined;
}

/**
 * Renders one page. `source` is the Markdown file's absolute path, so its relative links to other docs pages and
 * articles become site routes; `base` is the site's public base path, with a trailing slash.
 */
export async function renderMarkdown(markdown: string, source: string, base: string): Promise<RenderedPage> {
  const shiki = await getHighlighter();
  const headings: Heading[] = [];
  const anchor = slugger();

  const rewrite = (href: string): string => {
    if (/^[a-z][a-z\d+.-]*:/iu.test(href) || href.startsWith('#')) return href;
    const [path = '', hash] = href.split('#', 2);
    if (!path.endsWith('.md')) return href;
    const route = routeOf(resolve(dirname(source), decodeURIComponent(path)));
    return route === undefined ? href : `${base}${route}${hash ? `#${hash}` : ''}`;
  };

  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        const id = anchor(text);
        const inner = this.parser.parseInline(tokens);
        if (depth === 2 || depth === 3) headings.push({ id, depth, html: inner, text: textOf(inner) });
        return `<h${depth} id="${id}"><a class="heading-anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${depth}>\n`;
      },
      code({ text, lang }: Tokens.Code) {
        return codeBlock(shiki, text, (lang ?? '').trim().split(/\s/u)[0]!.toLowerCase());
      },
      link({ href, title, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const target = rewrite(href);
        const external = /^https?:/u.test(target);
        return `<a href="${escapeHtml(target)}"${title ? ` title="${escapeHtml(title)}"` : ''}`
          + `${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${inner}</a>`;
      },
    },
  });

  const html = (await marked.parse(markdown))
    .replaceAll('<table>', '<div class="table-wrap"><table>').replaceAll('</table>', '</table></div>');
  return { html, headings };
}

/** Extract search text from the parsed fragment. The result is text and must never be inserted as HTML. */
export function textOf(html: string): string {
  const parts: string[] = [];
  const pending: DefaultTreeAdapterMap['childNode'][] = parseFragment(html).childNodes.reverse();
  while (pending.length) {
    const node = pending.pop()!;
    if ('value' in node) parts.push(node.value);
    if (!('tagName' in node)) continue;
    if (['script', 'style', 'template'].includes(node.tagName)) continue;
    const classes = node.attrs.find(attr => attr.name === 'class')?.value.split(/\s+/u);
    if (classes?.includes('heading-anchor')) continue;
    if (classes?.includes('code-block')) { parts.push(' '); continue; }
    for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i]!);
  }
  return parts.join('');
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/gu, char => `&#${char.charCodeAt(0)};`);
}
