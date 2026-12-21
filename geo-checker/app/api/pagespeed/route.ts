import { checkPageSpeed } from '@/lib/pagespeed';
import { CheckError, validateUrl } from '@/lib/validateUrl';

// 성능은 10~45초 걸려서 /api/check와 나눴다. 화면이 다른 영역을 먼저 그리고 이 결과로 성능 줄만 채운다
// shortcut: 누구나 직접 호출해 API 키 사용량을 쓸 수 있다. 공개 전 IP별 호출 제한(CLAUDE.md 6장)과 함께 막을 것
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const input = (body as { url?: unknown } | null)?.url;
    if (typeof input !== 'string' || !input.trim()) {
      throw new CheckError('검사할 URL을 입력하세요.', 400);
    }
    // 구글 서버가 접속하므로 SSRF 위험은 없지만, 내부 주소를 구글에 넘기지 않도록 같은 검사를 거친다
    const url = await validateUrl(input);
    return Response.json(await checkPageSpeed(url.href));
  } catch (e) {
    if (e instanceof CheckError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error(e);
    return Response.json({ error: '검사 중 서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
