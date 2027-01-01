// On-demand *public facts* only. No planner records or session headers are
// forwarded to any other host. The cache key is a public institution ID.
import {lookupQS,subjectIndex} from './scholar-qs.js';

async function wikidata(request, ror) {
  const cache = globalThis.caches?.default;
  const publicKey = new Request(new URL('/.scholar-cache/wd-v1/' + ror, request.url));
  let prior;
  const now = Date.now();
  try {
    prior = await (await cache?.match(publicKey))?.json();
    if (prior && now - prior.checkedAt < 6 * 3600000) return prior;
  } catch { /* read-through cache only */ }
  // ROR was validated before interpolation. P459 fixes the methodology, and
  // exclusions make subject, sport and other partial results ineligible.
  const query = `SELECT ?q ?r ?d WHERE {
    ?q wdt:P6782 "${ror}"; p:P1352 ?s.
    ?s pq:P459 wd:Q1790510; ps:P1352 ?r; pq:P585 ?d; wikibase:rank ?tier.
    FILTER(?tier != wikibase:DeprecatedRank)
    FILTER NOT EXISTS {?s pq:P518 ?part}
    FILTER NOT EXISTS {?s pq:P641 ?field}
    FILTER NOT EXISTS {?s pq:P101 ?area}
  } ORDER BY DESC(?d) LIMIT 5`;
  try {
    // workerd under the existing compatibility date accepts manual, not error.
    // Never follow a redirect: only the fixed origin's 200 response is eligible.
    const response = await fetch('https://query.wikidata.org/sparql?' + new URLSearchParams({format:'json',query}), {
      method:'GET', redirect:'manual', signal:AbortSignal.timeout(5500),
      headers:{Accept:'application/sparql-results+json', 'User-Agent':'CareScholar/1.0 (https://github.com/dreamdavidmit-glitch/lynn-words)'}
    });
    if (response.status !== 200) { await response.body?.cancel(); throw Error(); }
    const rows = (await response.json()).results.bindings;
    if (!Array.isArray(rows)) throw Error();
    const candidates = rows.map(v => ({
      qid: /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(v.q?.value)?.[1],
      rank:v.r?.value, year:v.d?.value?.slice(0,4)
    })).filter(x => x.qid && /^[1-9]\d{0,3}$/.test(x.rank) && /^20\d\d$/.test(x.year) &&
       Number(x.year) <= new Date(now).getUTCFullYear()+1);
    const head = candidates[0];
    const agree = head && candidates.filter(x => x.year === head.year)
      .every(x => x.qid === head.qid && x.rank === head.rank);
    const value = {
      checkedAt:now,
      world: agree ? {rank:head.rank,year:head.year,url:'https://www.wikidata.org/wiki/'+head.qid+'#P1352'} : null
    };
    try {
      await cache?.put(publicKey, new Response(JSON.stringify(value), {
        headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=604800'}
      }));
    } catch { /* publishing the lookup does not require cache availability */ }
    return value;
  } catch {
    return {...(prior || {world:null,checkedAt:0}),unavailable:true};
  }
}

export async function schoolFacts(request, url, reply) {
  if (request.method !== 'GET') return reply({error:'请使用 GET 查询院校。'},405);
  if (url.searchParams.get('scope') === 'subjects') {
    return reply({bySchool:subjectIndex()}, 200);
  }
  const slug = url.searchParams.get('slug') || '';
  const ror = url.searchParams.get('ror') || '';
  if ((!slug && !ror) || (slug && !/^[a-z0-9-]{1,160}$/.test(slug)) ||
    (ror && !/^0[0-9a-z]{6}[0-9]{2}$/.test(ror))) return reply({error:'请重新选择大学。'},400);
  const [school, open] = await Promise.all([
    slug ? lookupQS(slug, '') : {world:null,subjects:[]},
    ror ? wikidata(request,ror) : {world:null,checkedAt:0}
  ]);
  return reply({school,open},200);
}
