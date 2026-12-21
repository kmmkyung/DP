import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';
import { getTitle } from '@/lib/checks/meta';

// 주소(href)나 링크 글자에 패턴이 들어간 첫 링크를 찾는다
function findLink($: CheerioAPI, pattern: RegExp): string | undefined {
  const el = $('a[href]')
    .filter((_, a) => pattern.test(`${$(a).attr('href')} ${$(a).text()}`))
    .first();
  return el.length ? `${$(el).text().trim() || '(글자 없음)'} → ${$(el).attr('href')}` : undefined;
}

export function checkAboutLink($: CheerioAPI): CheckResult {
  const found = findLink($, /about|company|소개|회사/i);
  return found
    ? { code: 'about_link', ratio: 1, detected: found, message: '소개 페이지 링크가 있습니다.', fix: '' }
    : {
        code: 'about_link',
        ratio: 0,
        detected: '없음',
        message: '소개 페이지 링크를 찾지 못했습니다.',
        fix: '회사·서비스 소개 페이지를 만들고 메뉴나 푸터에 링크하세요.',
      };
}

export function checkContact($: CheerioAPI): CheckResult {
  const found = findLink($, /^(tel|mailto):|contact|연락처|문의/i);
  return found
    ? { code: 'contact_info', ratio: 1, detected: found, message: '연락처 정보가 있습니다.', fix: '' }
    : {
        code: 'contact_info',
        ratio: 0,
        detected: '없음',
        message: '연락처 링크를 찾지 못했습니다.',
        fix: '전화(tel:)·이메일(mailto:) 링크나 문의 페이지 링크를 넣으세요.',
      };
}

// 4단계 결정: og:site_name이 title에 들어 있으면 1, site_name은 있는데 title에 없으면 0.5, site_name 없음 → 0
export function checkBrand($: CheerioAPI): CheckResult {
  const site = ($('meta[property]')
    .filter((_, el) => ($(el).attr('property') ?? '').toLowerCase() === 'og:site_name')
    .first()
    .attr('content') ?? '').trim();

  if (!site) {
    return {
      code: 'brand_match',
      ratio: 0,
      detected: 'og:site_name 없음',
      message: '브랜드명(og:site_name)이 지정되어 있지 않습니다.',
      fix: '<meta property="og:site_name" content="브랜드명">을 넣고, title에도 같은 브랜드명을 쓰세요.',
    };
  }
  const title = getTitle($);
  const match = title.toLowerCase().includes(site.toLowerCase());
  return {
    code: 'brand_match',
    ratio: match ? 1 : 0.5,
    detected: `site_name "${site}" / title "${title}"`,
    message: match ? 'title과 브랜드명이 일치합니다.' : 'title에 브랜드명이 들어 있지 않습니다.',
    fix: match ? '' : `title에 "${site}"를 함께 쓰세요. 예: "페이지 제목 | ${site}"`,
  };
}

// 참고 항목: 자동으로 판단할 수 없어 항상 na
export function checkContentFit(): CheckResult {
  return {
    code: 'content_fit',
    ratio: null,
    detected: '',
    message: '콘텐츠가 검색 의도에 맞는지는 사람이 직접 확인해야 합니다.',
    fix: '',
  };
}
