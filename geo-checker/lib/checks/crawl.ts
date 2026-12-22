import type { CheerioAPI } from 'cheerio';
import type { FetchResult } from '@/lib/fetchHtml';
import { isAllowed, type Robots } from '@/lib/robots';
import type { CheckResult } from '@/types/result';

// AI 검색에 사이트를 노출하는 봇. 학습용(GPTBot·ClaudeBot)은 차단해도 감점하지 않는다 (4단계 결정)
// 출처: developers.openai.com/api/docs/bots, support.claude.com 8896518, docs.perplexity.ai/guides/bots, Google common crawlers,
//       네이버 검색로봇 Yeti: https://searchadvisor.naver.com/guide/seo-basic-robots ("User-agent: Yeti")
export const SEARCH_BOTS = ['Googlebot', 'Yeti', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'];

const is5xx = (r: FetchResult) => r.status >= 500 || r.status === 429;

// robotsRes: /robots.txt 응답 (연결 실패면 null). 2xx면 robots에 해석 결과가 들어온다
export function checkRobotsExists(robotsRes: FetchResult | null): CheckResult {
  const code = 'robots_exists';
  if (!robotsRes) {
    return { code, ratio: null, detected: '', message: 'robots.txt를 확인하지 못했습니다. (연결 실패)', fix: '' };
  }
  const s = robotsRes.status;
  if (s >= 200 && s < 300) {
    return { code, ratio: 1, detected: `있음 (HTTP ${s})`, message: 'robots.txt가 있습니다.', fix: '' };
  }
  if (is5xx(robotsRes)) {
    return {
      code,
      ratio: 0,
      detected: `서버 오류 (HTTP ${s})`,
      message: '⚠ robots.txt가 서버 오류를 냅니다. 이 상태가 계속되면 구글이 크롤링을 멈춥니다.',
      fix: 'robots.txt가 200으로 응답하도록 서버를 고치세요.',
    };
  }
  return {
    code,
    ratio: 0,
    detected: `없음 (HTTP ${s})`,
    message: 'robots.txt가 없습니다.',
    fix: '사이트 루트에 robots.txt를 만들고 Sitemap: 줄로 사이트맵 주소를 알려 주세요.',
  };
}

// 이 페이지(path)에 검색 봇(SEARCH_BOTS)이 들어올 수 있는 비율
export function checkBotsAllowed(robotsRes: FetchResult | null, robots: Robots | null, path: string): CheckResult {
  const code = 'bots_allowed';
  if (!robotsRes) {
    return { code, ratio: null, detected: '', message: 'robots.txt를 확인하지 못해 검사하지 않습니다.', fix: '' };
  }
  if (is5xx(robotsRes)) {
    return {
      code,
      ratio: 0,
      engineRatio: { google: 0, naver: 0 },
      detected: `robots.txt 서버 오류 (HTTP ${robotsRes.status})`,
      message: 'robots.txt 서버 오류 때문에 검색 봇이 들어오지 못할 수 있습니다.',
      fix: 'robots.txt가 200으로 응답하도록 서버를 고치세요.',
    };
  }
  // 4xx(파일 없음)면 robots는 null → 제한 없음
  const blocked = robots ? SEARCH_BOTS.filter((b) => !isAllowed(robots, b, path)) : [];
  const allowed = SEARCH_BOTS.length - blocked.length;
  return {
    code,
    ratio: allowed / SEARCH_BOTS.length,
    // 엔진별 보기에서는 그 엔진의 검색 봇만 본다 (다른 AI 봇이 막혀도 네이버·구글 준비도는 깎이지 않음)
    engineRatio: { google: blocked.includes('Googlebot') ? 0 : 1, naver: blocked.includes('Yeti') ? 0 : 1 },
    detected: blocked.length ? `차단: ${blocked.join(', ')}` : `${SEARCH_BOTS.length}개 모두 허용`,
    message: blocked.length ? 'AI·검색 봇 일부가 이 페이지에 들어올 수 없습니다.' : '주요 검색 봇이 모두 들어올 수 있습니다.',
    fix: blocked.length ? `robots.txt에서 ${blocked.join(', ')}에 대한 Disallow를 확인하세요.` : '',
  };
}

// sitemapRes: robots.txt의 첫 Sitemap: 주소, 없으면 /sitemap.xml 응답
export function checkSitemap(sitemapRes: FetchResult | null, sitemapUrl: string): CheckResult {
  // shortcut: .gz 압축 사이트맵은 압축을 풀지 않고 정상 응답이면 인정한다. 내용 검사가 필요해지면 zlib로 풀 것
  const ok =
    !!sitemapRes &&
    sitemapRes.status >= 200 &&
    sitemapRes.status < 300 &&
    (/\.gz$/i.test(new URL(sitemapRes.finalUrl).pathname) || /<(urlset|sitemapindex)[\s>]/i.test(sitemapRes.html));
  return ok
    ? { code: 'sitemap_exists', ratio: 1, detected: sitemapUrl, message: '사이트맵이 있습니다.', fix: '' }
    : {
        code: 'sitemap_exists',
        ratio: 0,
        detected: `${sitemapUrl} ${sitemapRes ? `(HTTP ${sitemapRes.status})` : '(연결 실패)'}`,
        message: '사이트맵을 찾지 못했습니다.',
        fix: 'sitemap.xml을 만들고 robots.txt에 "Sitemap: 전체 주소" 줄을 넣으세요.',
      };
}

// 참고 항목: 점수에 반영되지 않는다 (rubric의 kind: 'ref')
export function checkLlmsTxt(res: FetchResult | null): CheckResult {
  // 없는 주소에 HTML 404 페이지를 200으로 주는 사이트가 있어 HTML이면 없는 것으로 본다
  const ok = !!res && res.status >= 200 && res.status < 300 && !/^\s*<(!doctype|html)/i.test(res.html);
  return {
    code: 'llms_txt',
    ratio: ok ? 1 : 0,
    detected: ok ? '있음' : '없음',
    message: '참고 항목입니다. 구글은 AI 기능에 llms.txt가 필요 없다고 밝혔습니다.',
    fix: '',
  };
}

// 구글 기준: robots·googlebot 대상 규칙에서 noindex 또는 none(= noindex, nofollow)이면 색인 차단. 대소문자 무시
// 출처: https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
const BLOCK = /\b(noindex|none)\b/i;

export function checkNoIndex($: CheerioAPI, headers: Headers): CheckResult {
  const found: string[] = [];

  $('meta[name]').each((_, el) => {
    const name = ($(el).attr('name') ?? '').toLowerCase();
    const content = $(el).attr('content') ?? '';
    if ((name === 'robots' || name === 'googlebot') && BLOCK.test(content)) {
      found.push(`<meta name="${name}" content="${content}">`);
    }
  });

  // 헤더는 "noindex" 또는 "googlebot: noindex"처럼 봇 이름을 앞에 붙일 수 있다. 다른 봇 대상 규칙은 제외
  // shortcut: "otherbot: nofollow, noindex"처럼 봇 이름 뒤에 규칙이 여러 개면 두 번째부터는 모든 봇 대상으로 본다. 오탐이 보고되면 파서로 바꿀 것
  const header = headers.get('x-robots-tag') ?? '';
  for (const m of header.matchAll(/(?:([\w-]+)\s*:\s*)?\b(noindex|none)\b/gi)) {
    const bot = m[1]?.toLowerCase();
    if (!bot || bot === 'googlebot') found.push(`X-Robots-Tag: ${header}`);
  }

  if (found.length) {
    return {
      code: 'no_noindex',
      ratio: 0,
      detected: [...new Set(found)].join(' / '),
      message: '⚠ 검색엔진 색인이 차단되어 있습니다. 이 상태에서는 검색 결과에 나오지 않습니다.',
      fix: '공개할 페이지라면 robots 메타 태그와 X-Robots-Tag 헤더에서 noindex·none을 지우세요.',
    };
  }
  return { code: 'no_noindex', ratio: 1, detected: '차단 없음', message: 'noindex 차단이 없습니다.', fix: '' };
}

// 구글: nosnippet·max-snippet은 AI 개요·AI 모드의 직접 입력에서도 뺀다
// 출처: https://developers.google.com/search/docs/fundamentals/gen-ai-controls
// nosnippet 또는 max-snippet:0 → 0 (스니펫 없음) / max-snippet:양수 → 0.5 (길이 제한) / 없음·-1(제한 없음) → 1
export function checkNoSnippet($: CheerioAPI, headers: Headers): CheckResult {
  const rules: string[] = [];
  $('meta[name]').each((_, el) => {
    const name = ($(el).attr('name') ?? '').toLowerCase();
    if (name === 'robots' || name === 'googlebot') rules.push($(el).attr('content') ?? '');
  });
  // 헤더는 봇 이름이 없거나 googlebot일 때만 (noindex 검사와 같은 방식)
  const header = headers.get('x-robots-tag') ?? '';
  for (const part of header.split(',')) {
    const m = part.trim().match(/^([\w-]+)\s*:\s*(.+)$/);
    if (!m || /^(max-snippet|max-image-preview|max-video-preview|unavailable_after)$/i.test(m[1])) rules.push(part);
    else if (m[1].toLowerCase() === 'googlebot') rules.push(m[2]);
  }
  const all = rules.join(',');
  const max = all.match(/max-snippet\s*:\s*(-?\d+)/i);
  if (/\bnosnippet\b/i.test(all) || (max && Number(max[1]) === 0)) {
    return {
      code: 'no_nosnippet',
      ratio: 0,
      detected: /\bnosnippet\b/i.test(all) ? 'nosnippet' : 'max-snippet:0',
      message: '검색 결과 요약(스니펫)이 막혀 있어 구글 AI 개요의 재료로 쓰이지 않습니다.',
      fix: '공개할 페이지라면 robots 메타 태그와 X-Robots-Tag에서 nosnippet·max-snippet:0을 지우세요.',
    };
  }
  if (max && Number(max[1]) > 0) {
    return {
      code: 'no_nosnippet',
      ratio: 0.5,
      detected: `max-snippet:${max[1]}`,
      message: '검색 결과 요약 길이가 제한되어 있습니다.',
      fix: '꼭 필요한 제한이 아니라면 max-snippet을 지우거나 -1(제한 없음)로 바꾸세요.',
    };
  }
  return { code: 'no_nosnippet', ratio: 1, detected: '제한 없음', message: '스니펫 제한이 없습니다.', fix: '' };
}

// 참고 항목: 없는 주소에 404·410을 주는지. 200이면 구글 Search Console에 soft 404로 나올 수 있다
// 출처: https://developers.google.com/crawling/docs/troubleshooting/http-status-codes
export function checkSoft404(res: FetchResult | null, probeUrl: string): CheckResult {
  const code = 'soft_404';
  if (!res) return { code, ratio: null, detected: '', message: '없는 주소를 요청했지만 응답이 없어 확인하지 못했습니다.', fix: '' };
  const ok = res.status === 404 || res.status === 410;
  return {
    code,
    ratio: ok ? 1 : 0,
    detected: `${new URL(probeUrl).pathname} → HTTP ${res.status}`,
    message: ok
      ? '참고 항목입니다. 없는 주소에 404를 정상으로 줍니다.'
      : '참고 항목입니다. 없는 주소에도 404가 아닌 응답을 줍니다. 앱처럼 화면을 그리는 사이트는 흔한 경우라 점수에는 넣지 않습니다.',
    fix: '',
  };
}
