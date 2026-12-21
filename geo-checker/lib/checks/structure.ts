import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';

// 점수 항목이 아니라 화면 안내용. JS를 실행해야 내용이 그려지는 페이지인지 추정한다
// 기준(5단계 기본값): 화면에 보일 글자(공백 제외)가 200자 미만 + <script> 있음 + 글자가 든 제목·문단이 없음
// 마지막 조건은 example.com처럼 원래 짧은 페이지를 JS 페이지로 오판하지 않기 위해
export function isJsRendered($: CheerioAPI): boolean {
  const body = $('body').clone();
  body.find('script, style, noscript, template, svg').remove();
  const textLength = body.text().replace(/\s+/g, '').length;
  const hasContent = body.find('h1, h2, h3, p').toArray().some((el) => $(el).text().trim() !== '');
  return textLength < 200 && $('script').length > 0 && !hasContent;
}

// 4단계 결정: 1개 → 1, 2개 이상 → 0.5, 0개 → 0
export function checkH1($: CheerioAPI): CheckResult {
  const count = $('h1').length;
  const ratio = count === 1 ? 1 : count > 1 ? 0.5 : 0;
  return {
    code: 'h1_single',
    ratio,
    detected: `${count}개`,
    message: count === 1 ? 'H1이 하나 있습니다.' : count > 1 ? `H1이 ${count}개입니다.` : 'H1이 없습니다.',
    fix: count === 1 ? '' : '페이지의 주제를 나타내는 H1을 하나만 두세요.',
  };
}

// 4단계 결정: 단계 건너뜀 0번 → 1, 1~2번 → 0.5, 3번 이상 → 0, 제목 태그 없음 → na
export function checkHeadingOrder($: CheerioAPI): CheckResult {
  const levels = $('h1, h2, h3, h4, h5, h6')
    .map((_, el) => Number(el.tagName.slice(1)))
    .get();

  if (levels.length === 0) {
    return { code: 'heading_order', ratio: null, detected: '', message: '제목 태그가 없어 검사하지 않습니다.', fix: '' };
  }

  // h2 다음 h4처럼 한 단계 넘게 내려가면 건너뜀. 올라가는 것(h4 → h2)은 정상
  const skips: string[] = [];
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1] + 1) skips.push(`h${levels[i - 1]}→h${levels[i]}`);
  }
  const ratio = skips.length === 0 ? 1 : skips.length <= 2 ? 0.5 : 0;
  return {
    code: 'heading_order',
    ratio,
    detected: skips.length ? `건너뜀 ${skips.length}번 (${skips.slice(0, 3).join(', ')})` : '순서 정상',
    message: skips.length ? '제목 단계를 건너뛴 곳이 있습니다.' : '제목 계층 순서가 올바릅니다.',
    fix: skips.length ? 'h2 다음에는 h3처럼 한 단계씩 내려가도록 제목 태그를 정리하세요.' : '',
  };
}

// 4단계 결정: 같은 사이트로 가는 다른 페이지 링크 5개 이상 → 1, 1~4개 → 0.5, 0개 → 0
export function checkInternalLinks($: CheerioAPI, finalUrl: string): CheckResult {
  const page = new URL(finalUrl);
  const host = (h: string) => h.replace(/^www\./, '');
  const targets = new Set<string>();

  $('a[href]').each((_, el) => {
    let u: URL;
    try {
      u = new URL($(el).attr('href') ?? '', page);
    } catch {
      return;
    }
    if (!u.protocol.startsWith('http') || host(u.hostname) !== host(page.hostname)) return;
    const key = u.pathname + u.search; // #앵커만 다른 링크는 같은 페이지로 본다
    if (key !== page.pathname + page.search) targets.add(key);
  });

  const n = targets.size;
  return {
    code: 'internal_links',
    ratio: n >= 5 ? 1 : n > 0 ? 0.5 : 0,
    detected: `${n}개`,
    message: n >= 5 ? '내부 링크가 충분합니다.' : n > 0 ? '내부 링크가 적습니다.' : '내부 링크가 없습니다.',
    fix: n >= 5 ? '' : '메뉴·본문에서 사이트의 다른 페이지로 가는 링크를 늘리세요.',
  };
}
