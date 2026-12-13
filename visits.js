const crypto = require('crypto');
const { Router } = require('express');
const rateLimit = require('express-rate-limit');

const EVENTS = ['visit', 'signup_view', 'register', 'checkout'];
const SOURCES = ['instagram', 'tiktok', 'youtube', 'facebook', 'whatsapp', 'google', 'app', 'outro', 'direto'];
const RETENTION_DAYS = 400;
const TZ = 'America/Sao_Paulo';

const BOT_UA = /bot|crawl|spider|slurp|uptimerobot|monitor|pingdom|statuscake|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp\/|telegram|discord|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp|httpclient|postman|insomnia|scrapy|phantom|selenium|puppeteer|playwright/i;

function ownerEmails() {
  return String(process.env.OWNER_EMAILS || 'jeff2008jl@gmail.com,jeff2008js@gmail.com')
    .split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
}

function isOwnerEmail(email) {
  return ownerEmails().includes(String(email || '').trim().toLowerCase());
}

function isBot(userAgent) {
  const ua = String(userAgent || '');
  return ua.length < 20 || BOT_UA.test(ua);
}

const SOURCE_HOSTS = [
  ['instagram', /(^|\.)instagram\.com$|^l\.instagram\.com$/],
  ['tiktok', /(^|\.)tiktok\.com$/],
  ['youtube', /(^|\.)youtube\.com$|(^|\.)youtu\.be$/],
  ['facebook', /(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/],
  ['whatsapp', /(^|\.)whatsapp\.com$|(^|\.)wa\.me$/],
  ['google', /(^|\.)google\.[a-z.]+$/]
];

function classifySource({ utm, referrer, userAgent }) {
  if (/SecaSaudavelApp\//.test(String(userAgent || ''))) return 'app';
  const tag = String(utm || '').trim().toLowerCase();
  if (tag) {
    if (/^(ig|insta)/.test(tag)) return 'instagram';
    if (/^(tt|tik)/.test(tag)) return 'tiktok';
    if (/^(yt|you)/.test(tag)) return 'youtube';
    if (/^(fb|face)/.test(tag)) return 'facebook';
    if (/^(wa|whats|zap)/.test(tag)) return 'whatsapp';
    if (SOURCES.includes(tag)) return tag;
    return 'outro';
  }
  let host = '';
  try { host = new URL(String(referrer || '')).hostname.toLowerCase(); } catch (_) { return 'direto'; }
  if (!host) return 'direto';
  if (/(^|\.)secasaudavel\.com\.br$|onrender\.com$|^localhost$|^127\./.test(host)) return 'direto';
  const match = SOURCE_HOSTS.find(([, pattern]) => pattern.test(host));
  return match ? match[0] : 'outro';
}

// Identificador anônimo: hash de IP + navegador com um sal que muda todo dia.
// Nada é guardado no navegador e o IP nunca é salvo.
function visitorId(req, secret) {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const salt = crypto.createHmac('sha256', secret).update('visits:' + day).digest();
  return crypto.createHmac('sha256', salt)
    .update(String(req.ip || '') + '|' + String(req.get('user-agent') || ''))
    .digest('base64url').slice(0, 22);
}

module.exports = function createVisits({ pool, secret, requireAuth, getUser }) {
  const router = Router();
  const trackLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

  async function sessionIsOwner(req) {
    if (!req.session?.userId) return false;
    const user = await getUser(req.session.userId);
    return !!user && isOwnerEmail(user.email);
  }

  async function record(req, event, { source, path, email } = {}) {
    try {
      if (!EVENTS.includes(event) || isBot(req.get('user-agent'))) return;
      if (email ? isOwnerEmail(email) : await sessionIsOwner(req)) return;
      const visitor = visitorId(req, secret);
      let src = SOURCES.includes(source) ? source : null;
      if (!src) {
        const last = await pool.query(
          `SELECT source FROM public.site_events
           WHERE visitor = $1 AND event = 'visit' AND created_at > NOW() - INTERVAL '1 day'
           ORDER BY (source <> 'direto') DESC, id DESC LIMIT 1`,
          [visitor]
        );
        src = last.rows[0]?.source || 'direto';
      }
      await pool.query(
        'INSERT INTO public.site_events (visitor, event, source, path) VALUES ($1, $2, $3, $4)',
        [visitor, event, src, path ? String(path).slice(0, 120) : null]
      );
    } catch (error) {
      console.error('Erro ao registrar visita:', error.message);
    }
  }

  router.post('/api/track', trackLimiter, async (req, res) => {
    const event = String(req.body?.event || '');
    if (!['visit', 'signup_view'].includes(event)) return res.status(400).json({ error: 'Evento inválido.' });
    const source = classifySource({ utm: req.body?.utm, referrer: req.body?.referrer, userAgent: req.get('user-agent') });
    await record(req, event, { source: event === 'visit' ? source : null, path: req.body?.path });
    return res.status(204).end();
  });

  router.get('/api/admin/visits', requireAuth, async (req, res) => {
    try {
      if (!(await sessionIsOwner(req))) return res.status(404).json({ error: 'Não encontrado.' });
      const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
      const since = `(date_trunc('day', NOW() AT TIME ZONE '${TZ}') - INTERVAL '${days - 1} days') AT TIME ZONE '${TZ}'`;
      const [funnel, sources, daily, now, totals] = await Promise.all([
        pool.query(
          `SELECT event, COUNT(DISTINCT (visitor, (created_at AT TIME ZONE '${TZ}')::date))::int AS people,
                  COUNT(*)::int AS hits
           FROM public.site_events WHERE created_at >= ${since} GROUP BY event`
        ),
        pool.query(
          `SELECT source,
                  COUNT(DISTINCT (visitor, (created_at AT TIME ZONE '${TZ}')::date)) FILTER (WHERE event = 'visit')::int AS visitors,
                  COUNT(*) FILTER (WHERE event = 'register')::int AS accounts
           FROM public.site_events WHERE created_at >= ${since}
           GROUP BY source ORDER BY visitors DESC, accounts DESC`
        ),
        pool.query(
          `SELECT to_char(d, 'YYYY-MM-DD') AS day,
                  COUNT(DISTINCT e.visitor) FILTER (WHERE e.event = 'visit')::int AS visitors,
                  COUNT(e.id) FILTER (WHERE e.event = 'register')::int AS accounts
           FROM generate_series((NOW() AT TIME ZONE '${TZ}')::date - ${days - 1}, (NOW() AT TIME ZONE '${TZ}')::date, INTERVAL '1 day') AS d
           LEFT JOIN public.site_events e ON e.created_at >= ${since} AND (e.created_at AT TIME ZONE '${TZ}')::date = d::date
           GROUP BY d ORDER BY d`
        ),
        pool.query(
          `SELECT COUNT(DISTINCT visitor)::int AS visitors FROM public.site_events
           WHERE event = 'visit' AND created_at > NOW() - INTERVAL '30 minutes'`
        ),
        pool.query(
          `SELECT (SELECT COUNT(*) FROM public.users WHERE lower(email) <> ALL($1::text[]))::int AS accounts,
                  (SELECT COUNT(DISTINCT s.user_id) FROM public.subscriptions s JOIN public.users u ON u.id = s.user_id
                   WHERE s.status = 'authorized' AND lower(u.email) <> ALL($1::text[]))::int AS premium`,
          [ownerEmails()]
        )
      ]);
      const byEvent = Object.fromEntries(funnel.rows.map(row => [row.event, row]));
      return res.json({
        days,
        onlineNow: now.rows[0].visitors,
        pageviews: byEvent.visit?.hits || 0,
        funnel: {
          visitors: byEvent.visit?.people || 0,
          signupViews: byEvent.signup_view?.people || 0,
          accounts: byEvent.register?.hits || 0,
          checkouts: byEvent.checkout?.hits || 0
        },
        sources: sources.rows,
        daily: daily.rows,
        totals: totals.rows[0]
      });
    } catch (error) {
      console.error('Erro ao carregar estatísticas de visitas:', error);
      return res.status(500).json({ error: 'Não foi possível carregar as estatísticas.' });
    }
  });

  async function ensureTable() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.site_events (
        id BIGSERIAL PRIMARY KEY,
        visitor TEXT NOT NULL,
        event TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'direto',
        path TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query('CREATE INDEX IF NOT EXISTS idx_site_events_created ON public.site_events(created_at)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_site_events_visitor ON public.site_events(visitor, created_at)');
  }

  async function prune() {
    try {
      await pool.query(`DELETE FROM public.site_events WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS} days'`);
    } catch (error) {
      console.error('Erro ao limpar visitas antigas:', error.message);
    }
  }

  return { router, record, ensureTable, prune, isOwnerEmail };
};

module.exports.isBot = isBot;
module.exports.classifySource = classifySource;
