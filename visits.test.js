const assert = require('node:assert/strict');
const { test } = require('node:test');
const { isBot, classifySource } = require('./visits');

const chrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

test('monitors, crawlers and scripts are not counted as visitors', () => {
  for (const ua of [
    'Mozilla/5.0+(compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'WhatsApp/2.23.20.0 A',
    'curl/8.5.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36',
    ''
  ]) assert.equal(isBot(ua), true, ua);
  assert.equal(isBot(chrome), false);
  assert.equal(isBot('Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 SecaSaudavelApp/Android/1.0.2 (play)'), false);
});

test('visits are attributed to the social network they came from', () => {
  assert.equal(classifySource({ utm: 'instagram' }), 'instagram');
  assert.equal(classifySource({ utm: 'ig' }), 'instagram');
  assert.equal(classifySource({ utm: 'TikTok' }), 'tiktok');
  assert.equal(classifySource({ utm: 'zap' }), 'whatsapp');
  assert.equal(classifySource({ utm: 'newsletter' }), 'outro');
  assert.equal(classifySource({ referrer: 'https://l.instagram.com/' }), 'instagram');
  assert.equal(classifySource({ referrer: 'https://www.tiktok.com/@seca' }), 'tiktok');
  assert.equal(classifySource({ referrer: 'https://m.youtube.com/' }), 'youtube');
  assert.equal(classifySource({ referrer: 'https://lm.facebook.com/' }), 'facebook');
  assert.equal(classifySource({ referrer: 'https://www.google.com.br/' }), 'google');
  assert.equal(classifySource({ referrer: 'https://secasaudavel.com.br/guias' }), 'direto');
  assert.equal(classifySource({ referrer: '' }), 'direto');
  assert.equal(classifySource({ utm: 'instagram', userAgent: 'x SecaSaudavelApp/Android/1.0.2' }), 'app');
});
