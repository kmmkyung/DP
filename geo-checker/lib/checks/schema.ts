import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';

export interface JsonLd {
  blocks: number; // script 개수
  valid: number; // 문법이 맞는 script 개수
  types: Set<string>; // 어디든(@graph·배열 안 포함) 나온 @type 값
  keys: Set<string>; // 나온 속성 이름 (datePublished 등 확인용)
  sameAs: string[]; // sameAs 주소 (네이버 연관 채널 확인용)
}

// JSON 안 어디에 있든 @type·속성 이름·sameAs를 모은다
function walk(node: unknown, out: JsonLd) {
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, out));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      out.keys.add(key);
      if (key === '@type') [value].flat().forEach((t) => typeof t === 'string' && out.types.add(t));
      else if (key === 'sameAs') [value].flat().forEach((u) => typeof u === 'string' && out.sameAs.push(u));
      else walk(value, out);
    }
  }
}

// 페이지의 JSON-LD를 한 번만 파싱해서 여러 검사가 같이 쓴다
export function parseJsonLd($: CheerioAPI): JsonLd {
  const texts = $('script[type]')
    .filter((_, el) => ($(el).attr('type') ?? '').trim().toLowerCase() === 'application/ld+json')
    .map((_, el) => $(el).text())
    .get();
  const out: JsonLd = { blocks: texts.length, valid: 0, types: new Set(), keys: new Set(), sameAs: [] };
  for (const text of texts) {
    try {
      walk(JSON.parse(text), out);
      out.valid++;
    } catch {
      // 문법 오류인 블록은 개수에서만 빠진다
    }
  }
  return out;
}

// Organization과 그 하위 종류 중 자주 쓰는 것. 출처: https://developers.google.com/search/docs/appearance/structured-data/organization
// shortcut: schema.org의 하위 종류(LocalBusiness 아래 수백 개)를 다 넣지 않았다. 빠진 종류가 보고되면 추가할 것
const ORG_TYPES = new Set([
  'Organization', 'Corporation', 'LocalBusiness', 'OnlineBusiness', 'OnlineStore', 'NGO', 'EducationalOrganization',
  'GovernmentOrganization', 'MedicalOrganization', 'NewsMediaOrganization', 'ProfessionalService', 'Store',
  'Restaurant', 'FinancialService', 'LegalService', 'HealthAndBeautyBusiness', 'HomeAndConstructionBusiness',
  'MedicalBusiness', 'RealEstateAgent', 'TravelAgency', 'AutomotiveBusiness', 'FoodEstablishment', 'LodgingBusiness',
  'SportsOrganization', 'PerformingGroup', 'Airline', 'Consortium', 'ResearchOrganization', 'WorkersUnion',
]);

// JSON-LD 항목(존재·문법·@type·Organization·작성일)을 한 번에 검사한다
export function checkSchema($: CheerioAPI, ld: JsonLd = parseJsonLd($)): CheckResult[] {

  if (ld.blocks === 0) {
    const na = (code: string): CheckResult => ({
      code,
      ratio: null,
      detected: '',
      message: 'JSON-LD가 없어 검사하지 않습니다.',
      fix: '',
    });
    return [
      {
        code: 'jsonld_exists',
        ratio: 0,
        detected: '없음',
        message: 'JSON-LD가 없습니다.',
        fix: '<script type="application/ld+json">으로 Organization, WebSite 같은 JSON-LD를 넣으세요. (Microdata·RDFa는 인정하지 않습니다)',
      },
      na('jsonld_valid'),
      na('jsonld_type'),
      na('jsonld_org'),
      { code: 'jsonld_dates', ratio: 0, detected: 'JSON-LD 없음', message: '참고 항목입니다.', fix: '' },
    ];
  }

  const { blocks, valid, types } = { blocks: ld.blocks, valid: ld.valid, types: ld.types };
  const org = [...types].filter((t) => ORG_TYPES.has(t));
  const dates = ['datePublished', 'dateModified'].filter((k) => ld.keys.has(k));

  return [
    {
      code: 'jsonld_exists',
      ratio: 1,
      detected: `${blocks}개`,
      message: 'JSON-LD가 있습니다.',
      fix: '',
    },
    {
      code: 'jsonld_valid',
      ratio: valid / blocks,
      detected: `${blocks}개 중 ${valid}개 정상`,
      message: valid === blocks ? 'JSON-LD 문법이 올바릅니다.' : '문법 오류가 있는 JSON-LD가 있습니다.',
      fix: valid === blocks ? '' : '쉼표·따옴표·괄호를 확인하세요. 구글 리치 결과 테스트로 검사할 수 있습니다.',
    },
    {
      code: 'jsonld_type',
      ratio: types.size > 0 ? 1 : 0,
      detected: types.size > 0 ? [...types].join(', ') : '없음',
      message: types.size > 0 ? '@type이 지정되어 있습니다.' : 'JSON-LD에 @type이 없습니다.',
      fix: types.size > 0 ? '' : '"@type": "Organization"처럼 데이터 종류를 지정하세요.',
    },
    {
      code: 'jsonld_org',
      ratio: org.length ? 1 : 0,
      detected: org.length ? org.join(', ') : '없음',
      message: org.length ? '회사·단체 정보(Organization)가 있습니다.' : '회사·단체 정보(Organization)가 없습니다.',
      fix: org.length ? '' : 'JSON-LD에 "@type": "Organization"과 name·url·logo·sameAs를 넣으세요.',
    },
    {
      // 참고 항목. 출처: https://developers.google.com/search/docs/appearance/publication-dates
      code: 'jsonld_dates',
      ratio: dates.length ? 1 : 0,
      detected: dates.length ? dates.join(', ') : '없음',
      message: '참고 항목입니다. 글·소식 페이지라면 datePublished·dateModified를 넣는 것을 권장합니다.',
      fix: '',
    },
  ];
}
