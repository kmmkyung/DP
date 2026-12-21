import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';

// JSON 안 어디에 있든(@graph, 배열 안 포함) @type 값을 모두 모은다
function collectTypes(node: unknown, out: Set<string>) {
  if (Array.isArray(node)) {
    node.forEach((n) => collectTypes(n, out));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '@type') [value].flat().forEach((t) => typeof t === 'string' && out.add(t));
      else collectTypes(value, out);
    }
  }
}

// JSON-LD 세 항목(존재·문법·@type)을 한 번에 검사한다. 같은 script를 세 번 파싱하지 않기 위해
export function checkSchema($: CheerioAPI): CheckResult[] {
  const blocks = $('script[type]')
    .filter((_, el) => ($(el).attr('type') ?? '').trim().toLowerCase() === 'application/ld+json')
    .map((_, el) => $(el).text())
    .get();

  if (blocks.length === 0) {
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
    ];
  }

  let valid = 0;
  const types = new Set<string>();
  for (const text of blocks) {
    try {
      collectTypes(JSON.parse(text), types);
      valid++;
    } catch {
      // 문법 오류인 블록은 개수에서만 빠진다
    }
  }

  return [
    {
      code: 'jsonld_exists',
      ratio: 1,
      detected: `${blocks.length}개`,
      message: 'JSON-LD가 있습니다.',
      fix: '',
    },
    {
      code: 'jsonld_valid',
      ratio: valid / blocks.length,
      detected: `${blocks.length}개 중 ${valid}개 정상`,
      message: valid === blocks.length ? 'JSON-LD 문법이 올바릅니다.' : '문법 오류가 있는 JSON-LD가 있습니다.',
      fix: valid === blocks.length ? '' : '쉼표·따옴표·괄호를 확인하세요. 구글 리치 결과 테스트로 검사할 수 있습니다.',
    },
    {
      code: 'jsonld_type',
      ratio: types.size > 0 ? 1 : 0,
      detected: types.size > 0 ? [...types].join(', ') : '없음',
      message: types.size > 0 ? '@type이 지정되어 있습니다.' : 'JSON-LD에 @type이 없습니다.',
      fix: types.size > 0 ? '' : '"@type": "Organization"처럼 데이터 종류를 지정하세요.',
    },
  ];
}
