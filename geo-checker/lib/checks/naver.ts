import type { CheerioAPI } from 'cheerio';
import type { JsonLd } from '@/lib/checks/schema';
import type { CheckResult } from '@/types/result';

// 네이버 연관 채널: 루트 페이지 JSON-LD의 sameAs에 네이버 채널 주소가 있는지
// 출처: https://searchadvisor.naver.com/guide/structured-data-channel
//   "사이트의 루트 페이지에 기입된 구조화 데이터", 인식 채널 "네이버 블로그, 스마트스토어, 지식iN, 치지직, 클립"
// shortcut: 공식 예시에서 주소를 확인한 것은 blog.naver.com·smartstore.naver.com뿐이다.
//   지식iN·치지직은 알려진 도메인으로 넣었고, 클립은 주소 형식을 확인하지 못해 뺐다. 플레이스는 공식 목록에 없다
const CHANNEL_HOSTS: Record<string, string> = {
  'blog.naver.com': '블로그',
  'm.blog.naver.com': '블로그',
  'smartstore.naver.com': '스마트스토어',
  'm.smartstore.naver.com': '스마트스토어',
  'kin.naver.com': '지식iN',
  'chzzk.naver.com': '치지직',
};

export function checkNaverChannel(ld: JsonLd, finalUrl: string): CheckResult {
  const code = 'naver_channel';
  if (new URL(finalUrl).pathname !== '/') {
    return { code, ratio: null, detected: '', message: '네이버는 루트 페이지(첫 화면)의 연관 채널만 인식해 이 주소에서는 검사하지 않습니다.', fix: '' };
  }
  const found = new Set<string>();
  for (const u of ld.sameAs) {
    try {
      const name = CHANNEL_HOSTS[new URL(u).hostname.toLowerCase()];
      if (name) found.add(name);
    } catch {
      // 주소 형식이 아닌 값은 건너뜀
    }
  }
  return found.size
    ? { code, ratio: 1, detected: [...found].join(', '), message: '네이버 연관 채널이 연결되어 있습니다.', fix: '' }
    : {
        code,
        ratio: 0,
        detected: '없음',
        message: '네이버 블로그·스마트스토어 등 연관 채널이 연결되어 있지 않습니다.',
        fix: '첫 화면 JSON-LD(Organization 등)의 "sameAs"에 네이버 블로그·스마트스토어 주소를 넣으세요.',
      };
}

// 참고 항목: RSS·Atom 피드. 네이버 웹마스터도구가 RSS 제출을 받는다
// 출처: https://searchadvisor.naver.com/guide/request-feed
export function checkRss($: CheerioAPI): CheckResult {
  const feed = $('link[rel]')
    .filter((_, el) => /\balternate\b/i.test($(el).attr('rel') ?? '') && /application\/(rss|atom)\+xml/i.test($(el).attr('type') ?? ''))
    .first()
    .attr('href');
  return {
    code: 'rss_feed',
    ratio: feed ? 1 : 0,
    detected: feed ?? '없음',
    message: '참고 항목입니다. 새 글이 올라오는 사이트라면 RSS를 만들어 네이버 서치어드바이저에 제출하세요.',
    fix: '',
  };
}

// 참고 항목: 네이버 서치어드바이저 소유확인 meta 태그
// 소유확인은 meta 태그 또는 HTML 파일 업로드로 한다 (https://searchadvisor.naver.com/guide/seo-basic-intro).
// 파일 방식은 밖에서 보이지 않아 점수에 넣지 않는다.
// 태그 이름 확인 (2026-12-28): 서치어드바이저 사이트의 소유확인 화면 코드가 <meta name="naver-site-verification" content="…" />를
// 안내하고, HTML 파일 방식의 파일 내용도 "naver-site-verification: 키"다 (searchadvisor.naver.com의 /_v2/ 스크립트)
export function checkNaverVerify($: CheerioAPI): CheckResult {
  const has = $('meta[name]').toArray().some((el) => ($(el).attr('name') ?? '').toLowerCase() === 'naver-site-verification');
  return {
    code: 'naver_verify',
    ratio: has ? 1 : 0,
    detected: has ? '있음' : 'meta 태그 없음',
    message: has
      ? '참고 항목입니다. 네이버 소유확인 태그가 있습니다.'
      : '참고 항목입니다. 파일 업로드 방식으로 소유확인을 했다면 밖에서는 보이지 않습니다.',
    fix: '',
  };
}

// 참고 항목: 네이버 AI 출처설명 끄기. 사이트 주인의 선택이라 감점하지 않는다
// 출처: https://searchadvisor.naver.com/guide/markup-structure
//   "nosourceinfo를 사용하는 경우, 해당 사이트에 대해 AI로 자동 생성된 출처설명이 제공되지 않습니다"
export function checkNosourceinfo($: CheerioAPI): CheckResult {
  const on = $('meta[name]')
    .toArray()
    .some((el) => ($(el).attr('name') ?? '').toLowerCase() === 'robots' && /\bnosourceinfo\b/i.test($(el).attr('content') ?? ''));
  return {
    code: 'naver_nosourceinfo',
    ratio: on ? 0 : 1,
    detected: on ? 'nosourceinfo 사용 (출처설명 끔)' : '사용 안 함',
    message: '참고 항목입니다. nosourceinfo를 쓰면 네이버가 이 사이트에 대한 AI 출처설명을 보여 주지 않습니다.',
    fix: '',
  };
}
