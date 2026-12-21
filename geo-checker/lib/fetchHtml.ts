import { CheckError, validateUrl } from '@/lib/validateUrl';

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export interface FetchResult {
  html: string;
  finalUrl: string; // 리다이렉트를 따라간 뒤 실제로 받은 주소
  redirects: number; // 따라간 리다이렉트 횟수 (4단계 meta_redirects에서 사용)
  loadMs: number; // 첫 요청부터 본문을 다 읽을 때까지 걸린 시간
  headers: Headers; // 최종 응답 헤더 (X-Robots-Tag 검사용)
  status: number; // 최종 응답 상태 코드 (부가 파일에서 404·5xx 구분용)
}

// 부가 파일(robots.txt·sitemap·llms.txt): 5초 제한, 앞부분 512KB만 읽음 (구글도 robots.txt는 500KiB까지만 처리)
const SIDE_TIMEOUT_MS = 5_000;
const SIDE_MAX_BYTES = 512 * 1024;

// 크기 제한을 지키며 본문을 조금씩 읽는다. truncate면 에러 대신 앞부분만 남긴다
async function readLimited(res: Response, max = MAX_BYTES, truncate = false): Promise<Uint8Array> {
  if (!truncate && Number(res.headers.get('content-length')) > max) {
    await res.body?.cancel();
    throw new CheckError('페이지 크기가 5MB를 넘습니다.', 502);
  }
  if (!res.body) return new Uint8Array();

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (total + value.length > max) {
      await reader.cancel();
      if (!truncate) throw new CheckError('페이지 크기가 5MB를 넘습니다.', 502);
      chunks.push(value.subarray(0, max - total));
      total = max;
      break;
    }
    total += value.length;
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  return bytes;
}

// 인코딩 찾기: Content-Type 헤더 → <meta charset> → UTF-8 순서 (EUC-KR 사이트 대응)
function decode(bytes: Uint8Array, contentType: string): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  // 앞부분만 1바이트 단위로 읽어 meta 태그를 찾는다 (태그 자체는 영문이라 깨지지 않음)
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
  const fromMeta = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];

  for (const label of [fromHeader, fromMeta]) {
    if (!label) continue;
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      // 모르는 인코딩 이름이면 다음 후보로
    }
  }
  return new TextDecoder('utf-8').decode(bytes);
}

// side = 부가 파일 모드: 404·5xx·형식을 에러로 보지 않고 status와 함께 돌려준다
export async function fetchHtml(start: URL, side = false): Promise<FetchResult> {
  const startedAt = performance.now();
  // 리다이렉트를 포함한 전체 시간 제한
  const signal = AbortSignal.timeout(side ? SIDE_TIMEOUT_MS : TIMEOUT_MS);
  let url = start;

  try {
    for (let redirects = 0; ; redirects++) {
      // 리다이렉트를 자동으로 따라가지 않고 직접 처리 → 목적지도 검증하기 위해
      const res = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; GeoChecker/0.1)',
          Accept: side ? '*/*' : 'text/html,application/xhtml+xml',
        },
      });

      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        if (redirects >= MAX_REDIRECTS) {
          throw new CheckError(`리다이렉트가 ${MAX_REDIRECTS}번을 넘습니다.`, 502);
        }
        // Location이 "/ko"처럼 상대 주소일 수 있어 현재 주소 기준으로 완성한 뒤 다시 검증
        url = await validateUrl(new URL(location, url).href);
        continue;
      }

      const type = res.headers.get('content-type') ?? '';
      if (!side) {
        // fetch는 404·500에서도 에러를 던지지 않으므로 직접 확인
        if (!res.ok) {
          await res.body?.cancel();
          // 큰 사이트는 봇 차단으로 401·403·429를 주는 경우가 많다
          const blocked = [401, 403, 429].includes(res.status);
          throw new CheckError(
            blocked
              ? `사이트가 자동 검사를 막고 있어 확인할 수 없습니다. (HTTP ${res.status})`
              : `페이지를 가져오지 못했습니다. (HTTP ${res.status})`,
            502,
          );
        }
        // Content-Type이 아예 없는 서버도 있어 그때는 HTML로 보고 진행
        if (type && !/text\/html|application\/xhtml\+xml/i.test(type)) {
          await res.body?.cancel();
          throw new CheckError(`HTML 페이지가 아닙니다. (${type.split(';')[0]})`, 502);
        }
      }

      const html = decode(
        await readLimited(res, side ? SIDE_MAX_BYTES : MAX_BYTES, side),
        type,
      );
      return {
        html,
        finalUrl: url.href,
        redirects,
        loadMs: Math.round(performance.now() - startedAt),
        headers: res.headers,
        status: res.status,
      };
    }
  } catch (e) {
    if (e instanceof CheckError) throw e;
    if (e instanceof Error && e.name === 'TimeoutError') {
      throw new CheckError(`${TIMEOUT_MS / 1000}초 안에 응답이 없습니다.`, 504);
    }
    // DNS 실패, 연결 거부, 인증서 오류 등
    throw new CheckError('사이트에 연결할 수 없습니다.', 502);
  }
}

// 부가 파일 가져오기. 주소 검증부터 하고(Sitemap: 줄은 다른 호스트일 수 있음), 연결 실패·차단이면 null
export async function fetchText(href: string): Promise<FetchResult | null> {
  try {
    return await fetchHtml(await validateUrl(href), true);
  } catch {
    return null;
  }
}
