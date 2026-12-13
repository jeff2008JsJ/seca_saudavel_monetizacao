const { Router } = require('express');
const path = require('node:path');
const guides = require('./public-guides');

const router = Router();
const androidApk = 'seca-saudavel-1.0.2.apk';
const site = 'https://secasaudavel.com.br';
const email = 'jeff2008jl@gmail.com';
const categories = ['Alimentação', 'Treinos', 'Receitas', 'Hábitos'];
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });
const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const guidePath = guide => '/guias/' + guide.slug;
const categoryId = category => categories.indexOf(category) + 1;
const categoryPath = category => '/guias#tema-' + categoryId(category);

function nav(links, current) {
  return links.map(([href, label]) =>
    `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('');
}

function page({ path, title, description, label, content }) {
  const links = [['/guias', 'Guias'], ['/sobre', 'Sobre'], ['/contato', 'Contato']];
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <title>${escape(title)} | Seca Saudável</title>
  <link rel="canonical" href="${site}${path}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/public-pages.css">
</head>
<body>
  <a class="skip" href="#conteudo">Ir para o conteúdo</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/"><img src="/favicon.svg" width="34" height="34" alt="">Seca Saudável</a>
      <nav aria-label="Navegação principal">${nav(links, path)}<a class="app-link" href="/">Ir para o app</a></nav>
    </div>
  </header>
  <main id="conteudo" class="wrap">
    <div class="hero">
      <p class="eyebrow">${label}</p>
      <h1>${escape(title)}</h1>
      <p class="lede">${escape(description)}</p>
    </div>
    ${content}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-inner">
      <div><strong>Projeto Seca Saudável</strong><p>Conteúdo informativo para adultos, sem promessas de emagrecimento rápido.</p></div>
      <nav aria-label="Rodapé">${nav([...links, ['/privacidade', 'Privacidade'], ['/termos', 'Termos de uso']], path)}</nav>
    </div>
  </footer>
</body>
</html>`;
}

function guideCard(guide) {
  return `<li class="card"><h3><a href="${guidePath(guide)}">${escape(guide.title)}</a></h3>
    <p>${escape(guide.description)}</p></li>`;
}

const guidesPage = page({
  path: '/guias',
  title: 'Guias de saúde no dia a dia',
  description: 'Passos práticos para comer bem, se movimentar e cuidar da sua rotina. Escolha um tema e comece por onde fizer sentido para você.',
  label: 'Biblioteca gratuita',
  content: `<nav class="topics" aria-label="Temas dos guias">${nav(categories.map(category =>
    ['#tema-' + categoryId(category), category]))}</nav>
    ${categories.map(category => `<section class="category" id="tema-${categoryId(category)}">
      <h2>${category}</h2>
      <ul class="cards">${guides.filter(guide => guide.category === category).map(guideCard).join('')}</ul>
    </section>`).join('')}`
});

function guidePage(guide) {
  const related = guide.related.map(slug => guides.find(item => item.slug === slug));
  return page({
    path: guidePath(guide),
    title: guide.title,
    description: guide.description,
    label: `<a href="/guias">Guias</a> <span aria-hidden="true">/</span> <a href="${categoryPath(guide.category)}">${guide.category}</a>`,
    content: `<article class="card prose">
      <p class="byline">Por Projeto Seca Saudável · Atualizado em <time datetime="${guide.updated}">${date.format(new Date(guide.updated))}</time></p>
      ${guide.sections.map(([heading, ...paragraphs]) => `
      <section>
        <h2>${escape(heading)}</h2>
        ${paragraphs.map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}
      </section>`).join('')}
      <p class="notice">Este guia é informativo, voltado a adultos, e não substitui orientação individual de profissionais de saúde.</p>
      <h2>Fontes para consultar</h2>
      <ul>${guide.sources.map(([url, label]) => `<li><a href="${escape(url)}">${escape(label)}</a></li>`).join('')}</ul>
    </article>
    <section class="category">
      <h2>Continue lendo</h2>
      <ul class="cards">${related.map(guideCard).join('')}</ul>
      <p><a href="/guias">Ver todos os guias</a> · <a href="/">Conhecer o app Seca Saudável</a></p>
    </section>`
  });
}

const aboutPage = page({
  path: '/sobre',
  title: 'Sobre o Seca Saudável',
  description: 'Conheça o projeto que reúne guias gratuitos e ferramentas para construir hábitos de alimentação e movimento no seu ritmo.',
  label: 'O projeto',
  content: `<div class="institutional">
    <section class="card">
      <h2>Pequenos passos, no seu ritmo</h2>
      <p>O Seca Saudável é um projeto brasileiro oferecido por Jerfferson de Carvalho Santos. Ele reúne informações para adultos que querem organizar a alimentação, se movimentar com mais regularidade e acompanhar seus hábitos sem depender de dietas da moda.</p>
      <p>Os <a href="/guias">guias gratuitos</a> podem ser lidos sem cadastro. No <a href="/">aplicativo</a>, você encontra o desafio de 30 dias, sugestões de cardápios e ferramentas para organizar treinos e acompanhar sua rotina. Os <a href="/termos">Termos de uso</a> explicam os recursos e a assinatura opcional.</p>
    </section>
    <section class="card">
      <h2>Como preparamos os guias</h2>
      <p>Os textos são assinados pelo Projeto Seca Saudável e incluem a data de atualização e fontes para consulta. A ideia é traduzir recomendações gerais em exemplos que caibam na rotina: usar o que já está na despensa, ajustar a duração de um treino ou retomar um hábito depois de uma semana difícil.</p>
      <p>O conteúdo é educativo e não substitui diagnóstico, tratamento ou acompanhamento profissional. Não prometemos perda rápida de peso nem usamos um único indicador para definir saúde. Para sugerir uma correção ou falar sobre o projeto, use a <a href="/contato">página de contato</a>.</p>
    </section>
  </div>`
});

const contactPage = page({
  path: '/contato',
  title: 'Contato',
  description: 'Fale com o Seca Saudável para tirar dúvidas sobre o app, sugerir correções nos guias ou fazer uma solicitação de privacidade.',
  label: 'Atendimento',
  content: `<div class="institutional">
    <section class="card">
      <h2>Envie um e-mail</h2>
      <p>O responsável pelo projeto é Jerfferson de Carvalho Santos. Nosso canal de atendimento é <a href="mailto:${email}">${email}</a>.</p>
      <p>Se encontrou um erro ou quer sugerir uma melhoria, conte o que aconteceu e, se possível, inclua o endereço da página. Para dúvidas de assinatura ou acesso Premium, informe o e-mail usado no cadastro. Não envie senhas, códigos de acesso nem dados completos do seu cartão.</p>
    </section>
    <section class="card">
      <h2>Privacidade e LGPD</h2>
      <p>Para pedir acesso, correção ou exclusão de dados pessoais, ou tirar dúvidas sobre seu tratamento, envie uma <a href="mailto:${email}?subject=Privacidade%20e%20LGPD">solicitação sobre privacidade</a>. Consulte também a <a href="/privacidade">Política de privacidade</a> e as <a href="/excluir-conta">instruções para excluir a conta</a>.</p>
    </section>
  </div>`
});

const pages = new Map([
  ['/guias', guidesPage],
  ['/sobre', aboutPage],
  ['/contato', contactPage],
  ...guides.map(guide => [guidePath(guide), guidePage(guide)])
]);
for (const [path, html] of pages) {
  router.get(path, (req, res) => {
    if (req.path !== path) return res.redirect(301, path);
    res.type('html').send(html);
  });
}
router.get('/contato.html', (_req, res) => res.redirect(301, '/contato'));
router.get('/downloads/' + androidApk, (_req, res) => {
  res.type('application/vnd.android.package-archive').download(path.join(__dirname, 'public', 'downloads', androidApk));
});

const sitemap = [
  ...['/', '/guias', '/sobre', '/contato', '/privacidade', '/termos'].map(path => [path]),
  ...guides.map(guide => [guidePath(guide), guide.updated])
].map(([path, updated]) => `  <url><loc>${site}${path}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ''}</url>`).join('\n');
router.get('/sitemap.xml', (_req, res) => res.type('application/xml').send(
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap}\n</urlset>\n`
));

module.exports = router;
