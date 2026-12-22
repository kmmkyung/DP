import { load, type CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';
import type { FetchResult } from '@/lib/fetchHtml';

// 2단계 결정: title·description 모두 "비어 있지 않은 값이 있으면 1, 없으면 0" (길이 기준 없음)

// SVG 아이콘 안의 <title>은 페이지 제목이 아니므로 제외 (trust.ts의 브랜드명 검사도 사용)
export function getTitle($: CheerioAPI): string {
  return $('title')
    .filter((_, el) => $(el).closest('svg').length === 0)
    .first()
    .text()
    .trim();
}

export function checkMetaTitle($: CheerioAPI): CheckResult {
  const title = getTitle($);

  if (!title) {
    return {
      code: 'meta_title',
      ratio: 0,
      detected: '없음',
      message: 'title 태그가 없거나 비어 있습니다.',
      fix: '<head> 안에 페이지 내용을 설명하는 <title>을 넣으세요.',
    };
  }
  return {
    code: 'meta_title',
    ratio: 1,
    detected: title,
    message: 'title 태그가 있습니다.',
    fix: '',
  };
}

export function checkMetaDesc($: CheerioAPI): CheckResult {
  // name 값은 대소문자를 구분하지 않고 비교 (name="Description" 대응)
  const desc = ($('meta[name]')
    .filter((_, el) => ($(el).attr('name') ?? '').toLowerCase() === 'description')
    .first()
    .attr('content') ?? '').trim();

  if (!desc) {
    return {
      code: 'meta_desc',
      ratio: 0,
      detected: '없음',
      message: 'meta description이 없거나 비어 있습니다.',
      fix: '<head> 안에 <meta name="description" content="페이지 요약">을 넣으세요.',
    };
  }
  return {
    code: 'meta_desc',
    ratio: 1,
    detected: desc,
    message: 'meta description이 있습니다.',
    fix: '',
  };
}

export function checkCanonical($: CheerioAPI): CheckResult {
  // rel은 "canonical"처럼 하나일 수도, 공백으로 여러 값일 수도 있다
  const href = ($('link[rel]')
    .filter((_, el) => ($(el).attr('rel') ?? '').toLowerCase().split(/\s+/).includes('canonical'))
    .first()
    .attr('href') ?? '').trim();

  if (!href) {
    return {
      code: 'meta_canonical',
      ratio: 0,
      detected: '없음',
      message: 'canonical 지정이 없습니다.',
      fix: '<head> 안에 <link rel="canonical" href="이 페이지의 대표 주소">를 넣으세요.',
    };
  }
  return { code: 'meta_canonical', ratio: 1, detected: href, message: 'canonical이 지정되어 있습니다.', fix: '' };
}

// 4단계 결정: 0~1번 → 1, 2번 → 0.5, 3번 이상 → 0
export function checkRedirects(redirects: number): CheckResult {
  const ratio = redirects <= 1 ? 1 : redirects === 2 ? 0.5 : 0;
  return {
    code: 'meta_redirects',
    ratio,
    detected: `${redirects}번`,
    message: ratio === 1 ? '리다이렉트 단계가 적당합니다.' : `리다이렉트를 ${redirects}번 거칩니다.`,
    fix: ratio === 1 ? '' : '입력 주소에서 최종 주소로 한 번에 이동하도록 리다이렉트 규칙을 정리하세요.',
  };
}

// 오픈그래프 3종. 네이버: 검색 제목을 정할 때 오픈그래프 태그도 참고한다
// 출처: https://searchadvisor.naver.com/guide/markup-content
const OG = ['og:title', 'og:description', 'og:image'];

export function checkOgTags($: CheerioAPI): CheckResult {
  // property가 표준이지만 name으로 쓰는 사이트도 있어 둘 다 인정
  const found = OG.filter((p) =>
    $('meta').toArray().some((el) => {
      const key = ($(el).attr('property') ?? $(el).attr('name') ?? '').toLowerCase();
      return key === p && !!($(el).attr('content') ?? '').trim();
    }),
  );
  const missing = OG.filter((p) => !found.includes(p));
  return {
    code: 'og_tags',
    ratio: found.length / OG.length,
    detected: found.length ? `있음: ${found.join(', ')}` : '없음',
    message: missing.length ? '공유 카드(미리보기) 정보가 일부 없습니다.' : '공유 카드 정보(제목·설명·그림)가 있습니다.',
    fix: missing.length ? `<head>에 ${missing.map((p) => `<meta property="${p}" content="…">`).join(', ')}을 넣으세요.` : '',
  };
}

// 모바일 viewport. 출처: 네이버 https://searchadvisor.naver.com/guide/markup-mobile 의 반응형 웹 예시,
// 구글 모바일 우선 색인 https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing
// width=device-width → 1 / viewport는 있는데 다른 값 → 0.5 / 없음 → 0
export function checkViewport($: CheerioAPI): CheckResult {
  const el = $('meta[name]')
    .filter((_, e) => ($(e).attr('name') ?? '').toLowerCase() === 'viewport')
    .first();
  const content = (el.attr('content') ?? '').trim();
  if (!el.length) {
    return {
      code: 'viewport',
      ratio: 0,
      detected: '없음',
      message: '모바일 화면 설정(viewport)이 없습니다. 휴대폰에서 글자가 아주 작게 보일 수 있습니다.',
      fix: '<head>에 <meta name="viewport" content="width=device-width, initial-scale=1">을 넣으세요.',
    };
  }
  const ok = /width\s*=\s*device-width/i.test(content);
  return {
    code: 'viewport',
    ratio: ok ? 1 : 0.5,
    detected: content || '(빈 값)',
    message: ok ? '모바일 화면 설정이 있습니다.' : '모바일 화면 설정이 기기 폭에 맞춰져 있지 않습니다.',
    fix: ok ? '' : 'viewport content에 width=device-width를 넣으세요.',
  };
}

// 기본 주소 통일: http·www 반대 주소로 들어와도 같은 최종 주소로 가는지.
// 구글: 리다이렉트와 rel=canonical은 대표 주소를 정하는 강한 신호, HTTPS를 우선 대표 주소로 본다.
// 그래서 반대 주소가 따로 열려도 canonical이 최종 주소를 가리키면 통일된 것으로 본다
// 출처: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
// variants: 반대 주소와 그 응답 (연결 실패면 null = 그 주소는 열리지 않음 → 중복 아님)
export function checkHostUnified(finalUrl: string, variants: { url: string; res: FetchResult | null }[]): CheckResult {
  const final = new URL(finalUrl);
  if (final.protocol !== 'https:') {
    return {
      code: 'host_unified',
      ratio: 0,
      detected: finalUrl,
      message: 'HTTPS가 아닌 주소로 열립니다.',
      fix: 'HTTPS 인증서를 적용하고 http 주소는 https로 영구 리다이렉트(301)하세요.',
    };
  }
  let ok = 0;
  const dup: string[] = [];
  const byCanonical: string[] = [];
  for (const { url, res } of variants) {
    // 열리지 않거나 오류면 중복 페이지가 아니므로 빼고 본다
    if (!res || res.status < 200 || res.status >= 300) continue;
    if (new URL(res.finalUrl).origin === final.origin) {
      ok++;
      continue;
    }
    let canonical = '';
    try {
      const href = load(res.html)('link[rel~="canonical"]').first().attr('href');
      if (href) canonical = new URL(href, res.finalUrl).origin;
    } catch {
      // 잘못된 canonical 주소는 없는 것으로 본다
    }
    if (canonical === final.origin) {
      ok++;
      byCanonical.push(new URL(url).origin);
    } else dup.push(new URL(url).origin);
  }
  if (!ok && !dup.length) {
    return { code: 'host_unified', ratio: 1, detected: '다른 주소 버전이 열리지 않음', message: '주소가 하나로 통일되어 있습니다.', fix: '' };
  }
  return {
    code: 'host_unified',
    ratio: ok / (ok + dup.length),
    detected: dup.length
      ? `따로 열림: ${dup.join(', ')}`
      : byCanonical.length
        ? `${final.origin}로 모임 (${byCanonical.join(', ')}은 canonical로 지정)`
        : `${final.origin}로 모임`,
    message: dup.length ? '같은 사이트가 여러 주소로 따로 열립니다. 검색엔진이 중복 페이지로 볼 수 있습니다.' : '다른 주소로 들어와도 한 주소로 모입니다.',
    fix: dup.length ? `${dup.join(', ')}을 ${final.origin}로 영구 리다이렉트(301)하세요.` : '',
  };
}
