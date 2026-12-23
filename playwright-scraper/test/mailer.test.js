// Outgoing email: what is sent, and what happens when mail is not set up.
const assert = require('assert');
const mailer = require('../src/mailer');

(async () => {
  assert.strictEqual(mailer.configured({}), false);
  let called = 0;
  assert.strictEqual(await mailer.passwordReset('a@x.io', 'https://site/?reset=T', { env: {}, fetchImpl: async () => { called++; } }), false);
  assert.strictEqual(called, 0, 'nothing is sent when mail is not set up');

  const env = { EMAIL_API_KEY: 'key-123', EMAIL_FROM: 'Prospect Finder <no-reply@site.example>' };
  let seen = null;
  const ok = await mailer.invitation('b@y.io', { workspaceName: 'Acme <b>Sales</b>', inviterName: 'Ann', role: 'member', url: 'https://site/?invite=TOKEN' }, { env, fetchImpl: async (url, init) => { seen = { url, init }; return new Response('{}', { status: 200 }); } });
  assert.strictEqual(ok, true);
  assert.strictEqual(seen.url, 'https://api.resend.com/emails');
  assert.strictEqual(seen.init.headers.Authorization, 'Bearer key-123');
  const body = JSON.parse(seen.init.body);
  assert.deepStrictEqual(body.to, ['b@y.io']);
  assert.ok(body.text.includes('https://site/?invite=TOKEN') && body.html.includes('https://site/?invite=TOKEN'));
  assert.ok(!body.html.includes('<b>Sales</b>') && body.html.includes('&lt;b&gt;Sales'), 'names are escaped in the HTML part');
  assert.ok(!/apollo/i.test(seen.init.body));

  assert.strictEqual(await mailer.passwordReset('a@x.io', 'https://site/?reset=T', { env, fetchImpl: async () => new Response('no', { status: 422 }) }), false, 'a refusal is reported, not thrown');
  assert.strictEqual(await mailer.passwordReset('a@x.io', 'https://site/?reset=T', { env, fetchImpl: async () => { throw new Error('network'); } }), false);
  console.log('PASS: outgoing email');
})().catch((err) => { console.error('FAIL:', err); process.exit(1); });
