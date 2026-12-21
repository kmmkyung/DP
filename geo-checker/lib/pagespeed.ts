import type { CheckResult } from '@/types/result';

// 출처: https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed
// strategy 기본값이 desktop이라 mobile을 명시. category를 안 주면 performance만 검사
const ENDPOINT = 'https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed';
const TIMEOUT_MS = 45_000;

const na = (message: string): CheckResult => ({ code: 'pagespeed_mobile', ratio: null, detected: '', message, fix: '' });

// 4단계 결정: ratio = Lighthouse 성능 점수(0~1) 그대로. 실패하면 성능만 na, 다른 검사는 계속 진행 (에러를 던지지 않음)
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

    const lh = data?.lighthouseResult;
    const score = lh?.categories?.performance?.score;
    if ((lh?.runtimeError && lh.runtimeError.code !== 'NO_ERROR') || typeof score !== 'number') {
      return na('구글이 이 페이지의 성능을 측정하지 못했습니다.');
    }

    // 구간 문구는 Lighthouse 기준: 90 이상 좋음 / 50~89 개선 필요 / 49 이하 나쁨
    // 출처: https://developer.chrome.com/docs/lighthouse/performance/performance-scoring
    const points = Math.round(score * 100);
    return {
      code: 'pagespeed_mobile',
      ratio: score,
      detected: `${points}점 (모바일)`,
      message: points >= 90 ? '모바일 성능이 좋습니다.' : points >= 50 ? '모바일 성능을 개선할 여지가 있습니다.' : '모바일 성능이 나쁩니다.',
      fix: points >= 90 ? '' : 'PageSpeed Insights에서 이미지 용량, 사용하지 않는 JS·CSS, 서버 응답 시간 항목을 확인하세요.',
    };
  } catch {
    return na(`PageSpeed 응답이 ${TIMEOUT_MS / 1000}초 안에 오지 않아 성능은 검사하지 않았습니다.`);
  }
}
