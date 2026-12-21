import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';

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
