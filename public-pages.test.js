const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const express = require('express');
const publicPages = require('./public-pages');

const site = 'https://secasaudavel.com.br';
const app = express();
app.use(publicPages, express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
let server;
let origin;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));

async function fetchPage(route) {
  const response = await fetch(origin + route, { redirect: 'manual' });
  assert.equal(response.status, 200, route);
  assert.equal(response.headers.get('set-cookie'), null, route);
  return response;
}

test('the guide library and sitemap discover the same 10–15 public articles', async () => {
  const library = await (await fetchPage('/guias')).text();
  const links = [...library.matchAll(/href="(\/guias\/[a-z0-9-]+)"/g)].map(match => match[1]);
  assert.ok(links.length >= 10 && links.length <= 15);
  assert.equal(new Set(links).size, links.length);
  for (const category of ['Alimentação', 'Treinos', 'Receitas', 'Hábitos']) {
    assert.ok(library.includes(`<h2>${category}</h2>`));
  }
  const sitemap = await fetchPage('/sitemap.xml');
  assert.match(sitemap.headers.get('content-type'), /application\/xml/);
  const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locations.filter(url => url.startsWith(site + '/guias/')).sort(),
    links.map(link => site + link).sort());
  for (const page of ['/', '/guias', '/sobre', '/contato', '/privacidade', '/termos']) {
    assert.ok(locations.includes(site + page), page);
  }
  for (const link of links) {
    const response = await fetchPage(link);
    const article = await response.text();
    assert.ok(article.includes(`rel="canonical" href="${site + link}"`), link);
    assert.match(article, /<meta name="description" content="[^"]+"/);
    assert.match(article, /Por Projeto Seca Saudável.*<time datetime="\d{4}-\d{2}-\d{2}">/);
    assert.ok(article.includes('não substitui orientação individual'));
    const related = [...article.matchAll(/href="(\/guias\/[a-z0-9-]+)"/g)].map(match => match[1]);
    assert.ok(related.length >= 2 && related.every(route => route !== link && links.includes(route)), link);
    assert.doesNotMatch(article, /<script\b/);
  }
  assert.equal((await fetch(origin + '/guias/nao-existe')).status, 404);
  assert.ok((await (await fetchPage('/robots.txt')).text()).includes(`Sitemap: ${site}/sitemap.xml`));
});

test('institutional and legal pages are public and linked from the home footer', async () => {
  const home = readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const footer = home.match(/<footer>([\s\S]*?)<\/footer>/)[1];
  for (const route of ['/guias', '/sobre', '/contato', '/privacidade', '/termos']) {
    assert.ok(footer.includes(`href="${route}"`));
    assert.match((await fetchPage(route)).headers.get('content-type'), /text\/html/);
  }
  for (const route of ['/sobre', '/contato']) {
    const body = await (await fetchPage(route)).text();
    assert.ok(body.includes('Jerfferson de Carvalho Santos'));
    assert.ok(body.includes(`rel="canonical" href="${site + route}"`));
  }
  assert.ok((await (await fetchPage('/contato')).text()).includes('mailto:jeff2008jl@gmail.com'));
  const legacy = await fetch(origin + '/contato.html', { redirect: 'manual' });
  assert.equal(legacy.status, 301);
  assert.equal(legacy.headers.get('location'), '/contato');
});

test('the home page links to a downloadable Android release APK', async () => {
  const home = readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const link = home.match(/href="(\/downloads\/seca-saudavel-[\d.]+\.apk)" download/);
  assert.ok(link);
  const [, route] = link;
  const response = await fetchPage(route);
  assert.equal(response.headers.get('content-type'), 'application/vnd.android.package-archive');
  assert.equal(response.headers.get('content-disposition'), `attachment; filename="${path.basename(route)}"`);
  const apk = Buffer.from(await response.arrayBuffer());
  assert.equal(apk.readUInt32LE(0), 0x04034b50);
  assert.deepEqual(apk, readFileSync(path.join(__dirname, 'public', route)));
});
