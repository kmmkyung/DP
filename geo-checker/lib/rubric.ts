import type { AreaCode, Engine, ItemKind } from '@/types/result';

// v1.1 (2026-12-22): 성능을 Lighthouse 실험실 점수에서 실사용자 Core Web Vitals로 바꿈
export const RUBRIC_VERSION = 'v1.1';
export const RUBRIC_DATE = '2026-12-22';

export const AREA_TITLES: Record<AreaCode, string> = {
  crawl: '크롤링·접근',
  meta: '메타·기본 태그',
  schema: 'JSON-LD',
  structure: '문서 구조',
  image: '이미지',
  trust: '신뢰 신호',
  perf: '성능',
};

export const ENGINE_TITLES: Record<Engine, string> = {
  naver: '네이버',
  google: '구글',
};

// 엔진 꼬리표 규칙: 두 검색엔진 모두에 해당하는 공통 항목은 둘 다 붙인다.
// 한쪽 문서에서만 근거를 확인한 항목은 그쪽만 붙인다 (JSON-LD·PageSpeed는 구글 문서·도구 기준).
// 참고 항목은 점수가 없어 꼬리표를 붙이지 않는다
const BOTH: Engine[] = ['naver', 'google'];
const GOOGLE: Engine[] = ['google'];
const NONE: Engine[] = [];

export interface RubricItem {
  code: string;
  area: AreaCode;
  title: string;
  kind: ItemKind;
  max: number;
  engines: Engine[];
}

export const RUBRIC: RubricItem[] = [
  // 크롤링·접근 (25)
  { code: 'robots_exists',   area: 'crawl', title: 'robots.txt 존재',        kind: 'scored', max: 3, engines: BOTH },
  { code: 'bots_allowed',    area: 'crawl', title: '주요 봇 허용 여부',       kind: 'scored', max: 10, engines: BOTH },
  { code: 'no_noindex',      area: 'crawl', title: 'noindex 차단 없음',       kind: 'scored', max: 7, engines: BOTH },
  { code: 'sitemap_exists',  area: 'crawl', title: 'sitemap.xml 존재',        kind: 'scored', max: 5, engines: BOTH },
  { code: 'llms_txt',        area: 'crawl', title: 'llms.txt (참고)',         kind: 'ref',    max: 0, engines: NONE },
  // 메타·기본 태그 (15)
  { code: 'meta_title',      area: 'meta', title: 'title 태그',               kind: 'scored', max: 5, engines: BOTH },
  { code: 'meta_desc',       area: 'meta', title: 'meta description',         kind: 'scored', max: 5, engines: BOTH },
  { code: 'meta_canonical',  area: 'meta', title: 'canonical 지정',           kind: 'scored', max: 3, engines: BOTH },
  { code: 'meta_redirects',  area: 'meta', title: '리다이렉트 단계',           kind: 'scored', max: 2, engines: BOTH },
  // JSON-LD (15) — Microdata·RDFa는 인정하지 않음 (4단계 결정)
  { code: 'jsonld_exists',   area: 'schema', title: 'JSON-LD 존재',           kind: 'scored', max: 8, engines: GOOGLE },
  { code: 'jsonld_valid',    area: 'schema', title: 'JSON-LD 문법 유효',       kind: 'scored', max: 4, engines: GOOGLE },
  { code: 'jsonld_type',     area: 'schema', title: '적절한 @type 사용',       kind: 'scored', max: 3, engines: GOOGLE },
  // 문서 구조 (15)
  { code: 'h1_single',       area: 'structure', title: 'H1 하나',             kind: 'scored', max: 5, engines: BOTH },
  { code: 'heading_order',   area: 'structure', title: '제목 계층 순서',       kind: 'scored', max: 4, engines: BOTH },
  { code: 'internal_links',  area: 'structure', title: '내부 링크',            kind: 'scored', max: 6, engines: BOTH },
  // 이미지 (10)
  { code: 'img_alt',         area: 'image', title: '이미지 alt 속성',          kind: 'scored', max: 10, engines: BOTH },
  // 신뢰 신호 (10)
  { code: 'about_link',      area: 'trust', title: '소개 페이지 링크',         kind: 'scored', max: 4, engines: BOTH },
  { code: 'contact_info',    area: 'trust', title: '연락처 정보',              kind: 'scored', max: 3, engines: BOTH },
  { code: 'brand_match',     area: 'trust', title: '브랜드명 일관성',          kind: 'scored', max: 3, engines: BOTH },
  { code: 'content_fit',     area: 'trust', title: '콘텐츠 적합성 (사람 판단)', kind: 'ref',    max: 0, engines: NONE },
  // 성능 (10)
  { code: 'pagespeed_mobile', area: 'perf', title: '실사용자 속도 (Core Web Vitals)',        kind: 'scored', max: 10, engines: GOOGLE },
];

const sum = RUBRIC.filter((i) => i.kind === 'scored').reduce((s, i) => s + i.max, 0);
if (sum !== 100) {
  throw new Error(`RUBRIC 합계가 100이 아닙니다: ${sum}`);
}
