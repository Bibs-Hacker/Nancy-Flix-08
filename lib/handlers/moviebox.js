/* MovieBox provider adapter.
 * Proxies only the documented OmegaTech download action. The adapter deliberately
 * does not invent catalogue/search/stream endpoints that have not been supplied.
 */
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok:false, error:'method_not_allowed' });
  const q = req.query || {};
  const subjectId = typeof q.subjectId === 'string' ? q.subjectId.trim() : '';
  const detailPath = typeof q.detailPath === 'string' ? q.detailPath.trim() : '';
  const se = typeof q.se === 'string' ? q.se.trim() : '';
  const ep = typeof q.ep === 'string' ? q.ep.trim() : '';
  if (!/^\d{5,30}$/.test(subjectId) || !/^[a-zA-Z0-9_-]{1,160}$/.test(detailPath))
    return res.status(400).json({ ok:false, error:'invalid_subject_reference' });
  if ((se && !/^\d{1,3}$/.test(se)) || (ep && !/^\d{1,4}$/.test(ep)))
    return res.status(400).json({ ok:false, error:'invalid_episode_reference' });
  const url = new URL('https://api.omegatech.app/api/movie/MovieBox-pro');
  url.searchParams.set('action','download');
  url.searchParams.set('subjectId',subjectId);
  url.searchParams.set('detailPath',detailPath);
  if (se) url.searchParams.set('se',se);
  if (ep) url.searchParams.set('ep',ep);
  try {
    const upstream = await fetch(url.toString(), { headers:{ Accept:'application/json' }, signal:AbortSignal.timeout(20000) });
    const body = await upstream.json().catch(()=>null);
    if (!body || typeof body !== 'object') return res.status(502).json({ ok:false, error:'provider_invalid_response' });
    return res.status(upstream.ok ? 200 : 502).json(body);
  } catch (err) {
    return res.status(502).json({ ok:false, error:'provider_unreachable', message:'The movie provider could not be reached. Please try again later.' });
  }
};
