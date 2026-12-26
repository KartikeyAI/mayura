import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageLoader } from '../plugins/loaders.ts';
import { textOf } from '../plugins/markdown.ts';

test('search keeps visible text and decodes entities once', () => {
  assert.equal(textOf('<a class="heading-anchor">#</a>Types <em title="A > B">&amp; &#x3C;T&gt;</em>'), 'Types & <T>');
  assert.equal(textOf('A<div class="code-block"><pre>demo</pre></div>B<!-- note --><style>demo</style>'), 'A B');
  assert.equal(textOf('&amp;lt;'), '&lt;');
});

test('only static portable paths become lazy module imports', () => {
  assert.equal(pageLoader('doc', 'README'), '  ["README"]: () => import("virtual:mayura-doc/README"),');
  assert.equal(pageLoader('article', 'guides/ai-2'), '  ["guides/ai-2"]: () => import("virtual:mayura-article/guides/ai-2"),');
  for (const slug of ['../guide', '/docs', 'two//parts', 'a"b', 'bad\\path', 'query?', 'line\nbreak', '__proto__']) {
    assert.throws(() => pageLoader('doc', slug), /Invalid Markdown module path/u);
  }
});
