import type { AreaCode, ItemKind } from '@/types/result';

export const RUBRIC_VERSION = 'v1';
export const RUBRIC_DATE = '2026-12-21';

export const AREA_TITLES: Record<AreaCode, string> = {
  crawl: '크롤링·접근',
  meta: '메타·기본 태그',
  schema: 'JSON-LD',
  structure: '문서 구조',
  image: '이미지',
  trust: '신뢰 신호',
  perf: '성능',
};

export interface RubricItem {
  code: string;
  area: AreaCode;
  title: string;
  kind: ItemKind;
  max: number;
}

export const RUBRIC: RubricItem[] = [
  // 크롤링·접근 (25)
  { code: 'robots_exists',   area: 'crawl', title: 'robots.txt 존재',        kind: 'scored', max: 3 },
  { code: 'bots_allowed',    area: 'crawl', title: '주요 봇 허용 여부',       kind: 'scored', max: 10 },
  { code: 'no_noindex',      area: 'crawl', title: 'noindex 차단 없음',       kind: 'scored', max: 7 },
  { code: 'sitemap_exists',  area: 'crawl', title: 'sitemap.xml 존재',        kind: 'scored', max: 5 },
  { code: 'llms_txt',        area: 'crawl', title: 'llms.txt (참고)',         kind: 'ref',    max: 0 },
  // 메타·기본 태그 (15)
  { code: 'meta_title',      area: 'meta', title: 'title 태그',               kind: 'scored', max: 5 },
  { code: 'meta_desc',       area: 'meta', title: 'meta description',         kind: 'scored', max: 5 },
  { code: 'meta_canonical',  area: 'meta', title: 'canonical 지정',           kind: 'scored', max: 3 },
  { code: 'meta_redirects',  area: 'meta', title: '리다이렉트 단계',           kind: 'scored', max: 2 },
  // JSON-LD (15) — Microdata·RDFa는 인정하지 않음 (4단계 결정)
  { code: 'jsonld_exists',   area: 'schema', title: 'JSON-LD 존재',           kind: 'scored', max: 8 },
  { code: 'jsonld_valid',    area: 'schema', title: 'JSON-LD 문법 유효',       kind: 'scored', max: 4 },
  { code: 'jsonld_type',     area: 'schema', title: '적절한 @type 사용',       kind: 'scored', max: 3 },
  // 문서 구조 (15)
  { code: 'h1_single',       area: 'structure', title: 'H1 하나',             kind: 'scored', max: 5 },
  { code: 'heading_order',   area: 'structure', title: '제목 계층 순서',       kind: 'scored', max: 4 },
  { code: 'internal_links',  area: 'structure', title: '내부 링크',            kind: 'scored', max: 6 },
  // 이미지 (10)
  { code: 'img_alt',         area: 'image', title: '이미지 alt 속성',          kind: 'scored', max: 10 },
  // 신뢰 신호 (10)
  { code: 'about_link',      area: 'trust', title: '소개 페이지 링크',         kind: 'scored', max: 4 },
  { code: 'contact_info',    area: 'trust', title: '연락처 정보',              kind: 'scored', max: 3 },
  { code: 'brand_match',     area: 'trust', title: '브랜드명 일관성',          kind: 'scored', max: 3 },
  { code: 'content_fit',     area: 'trust', title: '콘텐츠 적합성 (사람 판단)', kind: 'ref',    max: 0 },
  // 성능 (10)
  { code: 'pagespeed_mobile', area: 'perf', title: '모바일 PageSpeed',        kind: 'scored', max: 10 },
];

const sum = RUBRIC.filter((i) => i.kind === 'scored').reduce((s, i) => s + i.max, 0);
if (sum !== 100) {
  throw new Error(`RUBRIC 합계가 100이 아닙니다: ${sum}`);
}
