import { load } from 'cheerio';
import { checkBotsAllowed, checkLlmsTxt, checkNoIndex, checkRobotsExists, checkSitemap } from '@/lib/checks/crawl';
import { checkImgAlt } from '@/lib/checks/image';
import { checkCanonical, checkMetaDesc, checkMetaTitle, checkRedirects } from '@/lib/checks/meta';
import { checkSchema } from '@/lib/checks/schema';
import { checkH1, checkHeadingOrder, checkInternalLinks, isJsRendered } from '@/lib/checks/structure';
import { checkAboutLink, checkBrand, checkContact, checkContentFit } from '@/lib/checks/trust';
import { buildReport } from '@/lib/engine';
import { fetchHtml, fetchText } from '@/lib/fetchHtml';
import { parseRobots } from '@/lib/robots';
import { CheckError, validateUrl } from '@/lib/validateUrl';

// POST는 Cache Components에서도 캐시되지 않는다 → 요청마다 새로 검사
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new CheckError('요청 본문이 JSON이 아닙니다.', 400);
    }
    const input = (body as { url?: unknown } | null)?.url;
    if (typeof input !== 'string' || !input.trim()) {
      throw new CheckError('검사할 URL을 입력하세요.', 400);
    }

    const url = await validateUrl(input);
    const page = await fetchHtml(url);
    const $ = load(page.html);

    // PageSpeed(perf)는 10~45초 걸려 /api/pagespeed로 분리. 여기 결과에서는 na로 나오고 총점에서도 빠진다
    // 6단계에서 총점을 저장할 때는 두 결과를 합쳐 다시 계산할 것

    // 부가 파일: robots.txt·llms.txt는 동시에, sitemap은 robots.txt의 Sitemap: 주소를 알아야 해서 그다음
    const final = new URL(page.finalUrl);
    const [robotsRes, llmsRes] = await Promise.all([
      fetchText(`${final.origin}/robots.txt`),
      fetchText(`${final.origin}/llms.txt`),
    ]);
    const robotsOk = !!robotsRes && robotsRes.status >= 200 && robotsRes.status < 300;
    const robots = robotsOk ? parseRobots(robotsRes.html) : null;
    let sitemapUrl = `${final.origin}/sitemap.xml`;
    try {
      if (robots?.sitemaps[0]) sitemapUrl = new URL(robots.sitemaps[0], final).href;
    } catch {
      // 잘못 적힌 Sitemap: 주소면 기본 위치를 확인
    }
    const sitemapRes = await fetchText(sitemapUrl);

    const results = [
      checkRobotsExists(robotsRes),
      checkBotsAllowed(robotsRes, robots, final.pathname + final.search),
      checkSitemap(sitemapRes, sitemapUrl),
      checkLlmsTxt(llmsRes),
      checkNoIndex($, page.headers),
      checkMetaTitle($),
      checkMetaDesc($),
      checkCanonical($),
      checkRedirects(page.redirects),
      ...checkSchema($),
      checkH1($),
      checkHeadingOrder($),
      checkInternalLinks($, page.finalUrl),
      checkImgAlt($),
      checkAboutLink($),
      checkContact($),
      checkBrand($),
      checkContentFit(),
    ];

    return Response.json(
      buildReport(results, { url: url.href, finalUrl: page.finalUrl, loadMs: page.loadMs, jsRendered: isJsRendered($) }),
    );
  } catch (e) {
    if (e instanceof CheckError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    // 예상 못 한 에러(개발자 실수 등)는 서버 로그에만 자세히 남기고, 응답에는 일반 문구만
    console.error(e);
    return Response.json({ error: '검사 중 서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
