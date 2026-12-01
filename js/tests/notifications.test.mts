// The alert text shows the member's name. Runs each notification string from locale/en.yml through format-message
// the way core's Translator.trans does (it takes a `user` parameter away and hands it on as `username`, and shows a
// missing parameter as "{undefined}"), with the parameters extend.ts passes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import formatMessage from 'format-message';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const strings = Object.fromEntries(
  [...read('../../locale/en.yml').matchAll(/^ {6}(communityReviews\w+): "(.*)"$/gm)].map(([, key, text]) => [key, text])
);

// The keys of the object extend.ts hands to t(`notifications.${type}`, { ... }).
const call = read('../src/forum/extend.ts').match(/t\(`notifications\.\$\{type\}`, \{(.*)\}\);/);
const passed = [...(call?.[1] ?? '').matchAll(/(\w+): /g)].map(([, key]) => key);

function trans(message: string, parameters: Record<string, unknown>) {
  const params = { ...parameters };
  if ('user' in params) {
    params.username ??= params.user;
    delete params.user;
  }
  formatMessage.setup({ missingTranslation: 'ignore' });

  return formatMessage.rich(message, params).map((part: unknown) => (part === undefined ? '{undefined}' : part));
}

test('extend.ts passes the member as {name} and the product as {item}', () => {
  assert.deepEqual(passed, ['name', 'item']);
});

test('every alert shows the member name and the product, in the same English as before', () => {
  const member = { tag: 'span', attrs: { className: 'username' }, children: 'Maya Lin' };
  const values: Record<string, unknown> = { name: member, item: 'Moka Pot' };
  const expected: Record<string, unknown[]> = {
    communityReviewsMerchantTagged: [member, ' tagged you as the merchant in a review of ', 'Moka Pot'],
    communityReviewsNewComment: [member, ' commented on ', 'Moka Pot'],
    communityReviewsNewReview: [member, ' reviewed ', 'Moka Pot'],
  };

  assert.deepEqual(Object.keys(strings).sort(), Object.keys(expected));
  for (const [key, parts] of Object.entries(expected)) {
    const rendered = trans(strings[key], Object.fromEntries(passed.map((param) => [param, values[param]])));
    assert.deepEqual(rendered, parts, key);
  }
});
