import type { CheckResult } from '@/types/result';

// 출처: https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed
// strategy 기본값이 desktop이라 mobile을 명시. category를 안 주면 performance만 검사
const ENDPOINT = 'https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed';
const TIMEOUT_MS = 45_000;

const na = (message: string): CheckResult => ({ code: 'pagespeed_mobile', ratio: null, detected: '', message, fix: '' });

// 지표별 판정. category 값(FAST·AVERAGE·SLOW·NONE)은 API 문서에 나온 것
// 출처: https://developers.google.com/speed/docs/insights/v5/reference/pagespeedapi/runpagespeed
const CATEGORY_RATIO: Record<string, number> = { FAST: 1, AVERAGE: 0.5, SLOW: 0 };
const LABEL: Record<string, string> = { FAST: '좋음', AVERAGE: '개선 필요', SLOW: '나쁨' };
// 지표 이름은 INTERACTION_TO_NEXT_PAINT만 문서 예제에서 확인했다. LCP·CLS 키 이름은 공식 목록이 없어 앞부분으로 찾는다
const CWV: [string, RegExp][] = [
  ['LCP', /^LARGEST_CONTENTFUL_PAINT/],
  ['INP', /^INTERACTION_TO_NEXT_PAINT/],
  ['CLS', /^CUMULATIVE_LAYOUT_SHIFT/],
];

type Metrics = Record<string, { category?: string }>;

// Core Web Vitals 판정 규칙 (PSI 문서): LCP·CLS 중 하나라도 데이터가 없으면 평가 불가, INP는 없으면 빼고 본다.
// ratio = 지표별 점수 평균 (좋음 1 / 개선 필요 0.5 / 나쁨 0). 세 지표가 모두 좋음이면 1 = 공식 "통과"와 같다. 0.5는 자체 기준
function assess(exp: { metrics?: Metrics } | undefined): { ratio: number; parts: string[] } | null {
  const metrics = exp?.metrics ?? {};
  const found: [string, string][] = [];
  for (const [label, re] of CWV) {
    const key = Object.keys(metrics).find((k) => re.test(k));
    const cat = key ? metrics[key].category : undefined;
    if (cat && cat in CATEGORY_RATIO) found.push([label, cat]);
  }
  const names = found.map(([l]) => l);
  if (!names.includes('LCP') || !names.includes('CLS')) return null;
  const ratio = found.reduce((s, [, c]) => s + CATEGORY_RATIO[c], 0) / found.length;
  return { ratio: Math.round(ratio * 100) / 100, parts: found.map(([l, c]) => `${l} ${LABEL[c]}`) };
}

// 실패하면 성능만 na, 다른 검사는 계속 진행 (에러를 던지지 않음)
export async function checkPageSpeed(url: string): Promise<CheckResult> {
  // 서버 전용 환경변수 (NEXT_PUBLIC_이 아니라서 브라우저로 나가지 않음)
  const key = process.env.PAGESPEED_API_KEY;
  if (!key) return na('PageSpeed API 키가 설정되지 않아 성능은 검사하지 않았습니다.');

  const query = new URLSearchParams({ url, strategy: 'mobile', category: 'performance', key });
  try {
    const res = await fetch(`${ENDPOINT}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      // 주소에 키가 들어 있으므로 주소는 로그에 남기지 않는다
      console.error('PageSpeed API 오류', res.status, data?.error?.message);
      return na(res.status === 429 ? 'PageSpeed API 사용량이 초과되어 성능은 검사하지 않았습니다.' : '구글이 이 페이지의 성능을 측정하지 못했습니다.');
    }

    // 실제 사용자 데이터(CrUX)로 채점한다. 구글 검색이 쓰는 것은 Lighthouse 실험실 점수가 아니라 실사용 Core Web Vitals다
    // 출처: https://developers.google.com/search/docs/appearance/page-experience ("Core Web Vitals are used by our ranking systems"),
    //       https://developers.google.com/speed/docs/insights/v5/about (페이지 데이터가 부족하면 사이트 전체(origin) 데이터로 대체)
    const lhScore = data?.lighthouseResult?.categories?.performance?.score;
    const lab = typeof lhScore === 'number' ? ` · 참고: Lighthouse ${Math.round(lhScore * 100)}점` : '';
    const page = assess(data?.loadingExperience);
    const origin = assess(data?.originLoadingExperience);
    // loadingExperience가 이미 origin 대체(origin_fallback)면 사이트 전체 데이터로 표시한다
    const pick = page && !data?.loadingExperience?.origin_fallback ? { a: page, scope: '이 페이지' } : (origin ?? page) ? { a: (origin ?? page)!, scope: '사이트 전체' } : null;
    if (!pick) {
      return {
        code: 'pagespeed_mobile',
        ratio: null,
        detected: `실사용자 데이터 없음${lab}`,
        message: '방문자 수가 적어 구글에 실제 사용자 속도 데이터가 없습니다. 성능은 채점하지 않습니다.',
        fix: '',
      };
    }
    const { ratio, parts } = pick.a;
    return {
      code: 'pagespeed_mobile',
      ratio,
      detected: `${pick.scope} 실사용자 모바일 · ${parts.join(', ')}${lab}`,
      message: ratio === 1 ? '실제 사용자 기준 Core Web Vitals가 모두 좋음입니다.' : '실제 사용자 기준 Core Web Vitals 중 개선이 필요한 지표가 있습니다.',
      fix: ratio === 1 ? '' : 'PageSpeed Insights의 "실제 사용자 경험" 영역에서 좋음이 아닌 지표(LCP·INP·CLS)를 확인하세요.',
    };
  } catch {
    return na(`PageSpeed 응답이 ${TIMEOUT_MS / 1000}초 안에 오지 않아 성능은 검사하지 않았습니다.`);
  }
}
