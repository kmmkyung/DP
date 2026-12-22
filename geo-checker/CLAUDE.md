<!-- @format -->

# GEO/SEO 검사 페이지 (geo-checker)

- 프로젝트 위치: `E:\git\DP\geo-checker`
- 마지막 갱신: 2026-12-21. **1~5단계 구현 완료.** 커밋은 아직 안 함 (DP 저장소 `rules/personal-animation` 브랜치에 추적되지 않은 상태. 어느 저장소·브랜치에 둘지 미정)

## 1. 확정된 결정

| 항목              | 결정                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 스택              | Next.js 16 (App Router, TypeScript), Tailwind 4, cheerio 1.2. `next.config.ts`에 `cacheComponents: true`                                                                                                                                               |
| `src/`            | 없음. 프로젝트 루트에 `app/ components/ lib/ types/`                                                                                                                                                                                                   |
| 채점 기준         | 7개 채점 영역 + 참고 항목 2개 (4장). soijeong(https://www.soijeong.com/geo)의 영역 이름 참고                                                                                                                                                           |
| 네이버·구글 구분  | **축으로 따로 채점하지 않고 꼬리표로 나눠 본다** (2026-12-22 결정). 항목마다 `engines` 꼬리표(`naver`·`google`, 공통이면 둘 다). 화면의 "검색엔진별 준비도"는 꼬리표 붙은 채점 항목만 모아 비율을 따로 계산하며, 총점·영역 점수에는 영향 없음. 봇 허용 항목은 `engineRatio`로 그 엔진의 봇(Yeti·Googlebot)만 본다. 엔진 줄도 영역 줄과 같은 방식으로 펼쳐진다 |
| GEO/SEO/AEO 3축   | **1차에서는 제외.** 2차에서 항목에 `axis` 태그를 추가하는 방식으로 검토                                                                                                                                                                                |
| **사용자 화면**   | **7개 영역과 검색엔진별 준비도를 ○△✕로 표시.** ○ 80점 이상 / △ 40~79점 / ✕ 40점 미만 / `-` 검사 안 함. **줄을 누르면 항목 목록이 펼쳐진다** (2026-12-22 결정, `<details>`): 실패·부분 → 해당 없음 → 통과 순, 실패·부분은 고칠 방법 한 줄, 해당 없음은 이유, 참고 항목은 감지값. 항목 점수 숫자와 총점은 여전히 화면에 안 보여줌                                                                                     |
| 기호 표시         | 글꼴마다 크기가 달라 SVG 아이콘으로 그림. 스크린리더용 이름: 양호·보통·미흡·검사 안 함. 기호 설명과 채점 기준 버전·날짜를 목록 아래에 표시                                                                                                             |
| **JS 실행 안 함** | 헤드리스 브라우저를 쓰지 않는다. AI 크롤러(ChatGPT·Claude 등)가 JS를 실행하지 않으므로 그들이 보는 화면 그대로 검사하는 게 GEO 목적에 맞다. 근거: Vercel "The rise of the AI crawler" (2024-12-17, https://vercel.com/blog/the-rise-of-the-ai-crawler) |
| JS 페이지 안내    | 글자(공백 제외) 200자 미만 + `<script>` 있음 + 글자 든 h1~h3·p 없음 → 결과 위에 안내 문구. 점수와 무관. 200자는 자체 기본값                                                                                                                            |
| 영역 이름         | `schema` 영역의 표시 이름은 **"JSON-LD"** (구조화 데이터 아님). Microdata·RDFa는 인정하지 않는다                                                                                                                                                       |
| 성능 표시         | PageSpeed는 10~45초 걸려 **별도 API로 분리**. 다른 6개 영역을 먼저 보여주고 성능 줄만 "측정 중…" 후 채운다                                                                                                                                             |
| 데이터 수집       | 개인정보 동의를 받고 수집, **공개는 집계 통계만** (7장)                                                                                                                                                                                                |

## 2. 미정 / 미확인

- 이메일/회사명을 실제로 받을지, 받는다면 이유와 보유 기간(제안: 진단 후 6개월).
- **soijeong의 실제 항목과 배점은 서버 쪽이라 확인하지 못했다.** 배점은 이 프로젝트의 자체 초안이다.
- 참고 사이트 두 곳(soijeong, geo.masstige.biz)의 정확도는 직접 검증하지 않았다.
- AI 크롤러의 JS 실행 여부는 2024년 조사 기준. 그 뒤 바뀌었을 수 있다. AI가 JSON-LD를 Microdata보다 잘 읽는지는 확인하지 못했다.
- PageSpeed 응답 시간은 공식 문서에 없다. 실측: example.com 0.8초, nextjs.org 10초, naver.com 43초.
- 배포 환경(Vercel 등)의 함수 실행 시간 제한과 PageSpeed 45초 대기가 맞는지 확인하지 않았다.
- 화면의 "측정 중에 다른 주소로 재검사" 경우는 실제로 눌러 보지 않았다 (최신 요청 번호만 반영하도록 코드는 있음).
- `llms.txt`: 구글은 AI 기능에 필요 없다고 밝혔다(2026-05 가이드). 그래서 참고 항목으로만 둔다.
- **확인됨 (2026-12-22):** 구글 AI Overviews·AI Mode는 별도 기술 요건이 없다. 색인되고 스니펫 자격이 있으면 된다. `nosnippet`·`max-snippet`은 AI Overviews의 직접 입력에서도 빼고, `Google-Extended` 차단은 Search(AI Overviews 포함)에 영향이 없다. Search Console의 "Search generative AI control"은 제외(opt-out) 설정이다. 출처: https://developers.google.com/search/docs/fundamentals/gen-ai-controls (Last updated 2026-11-24), https://developers.google.com/search/docs/appearance/ai-features
  - 그래서 지금 `no_noindex`는 `nosnippet`·`max-snippet`을 보지 않는다. AIO 항목을 만들 때 추가 후보.
- **확인됨 (2026-12-22):** 네이버 검색로봇 이름은 `Yeti`이고 `meta name="robots"`의 noindex를 따른다. AI 출처설명만 끄는 `content="nosourceinfo"`가 있다. 출처: https://searchadvisor.naver.com/guide/seo-basic-intro, https://searchadvisor.naver.com/guide/markup-structure
  - 네이버 AI 브리핑 전용 크롤러는 공식 문서에서 찾지 못했다(제3자 가이드는 Yeti 데이터를 쓴다고 설명). 확인되지 않음.
- **v2 채점 기준 후보표(초안):** `docs/rubric-v2-candidates.md`. 배점안과 남은 결정 4가지가 정리돼 있다. 확정 전까지 `lib/rubric.ts`는 v1.

## 3. 폴더 구조 (현재)

```
geo-checker/
├─ app/
│  ├─ layout.tsx               # lang="ko", 제목 "GEO/SEO 검사"
│  ├─ page.tsx                 # <Checker /> 하나
│  └─ api/
│     ├─ check/route.ts        # POST. 검증 → HTML → robots·llms·sitemap → 채점 → Report (성능 제외)
│     └─ pagespeed/route.ts    # POST. 성능만 (10~45초)
├─ components/Checker.tsx      # 'use client'. 입력 폼 + 7개 영역 ○△✕ + JS 페이지 안내
├─ lib/
│  ├─ validateUrl.ts           # SSRF 방어, CheckError
│  ├─ fetchHtml.ts             # fetchHtml(메인) / fetchText(부가 파일)
│  ├─ robots.ts                # robots.txt 해석 (구글 방식)
│  ├─ pagespeed.ts             # PageSpeed Insights API
│  ├─ engine.ts                # ratio → score, 영역·총점 집계
│  ├─ rubric.ts                # 채점표 (4장)
│  └─ checks/                  # crawl · meta · schema · structure · image · trust
├─ types/result.ts             # 타입
└─ .env.local                  # PAGESPEED_API_KEY (git에 안 올라감)
```

## 4. 채점표와 항목별 규칙 (확정, `lib/rubric.ts` v1.1 / 2026-12-22)

검사 함수는 `ratio`(0~1, 해당 없음은 `null`)만 돌려주고, 엔진이 `score = ratio × max`로 계산한다. 아래 기준은 이 프로젝트가 정한 것이며 구글 공식 기준이 아니다(출처를 적은 것 제외).

| 영역 (배점)         | 항목             | 배점 | ratio 규칙                                                                                                                                                                                                |
| ------------------- | ---------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 크롤링·접근 (25)    | robots.txt 존재  | 3    | 2xx → 1 / 4xx → 0 / 5xx·429 → 0 + "구글이 크롤링을 멈춤" 경고 / 연결 실패 → na                                                                                                                            |
|                     | 주요 봇 허용     | 10   | 검색 봇 5개(Googlebot, 네이버 Yeti, OAI-SearchBot, Claude-SearchBot, PerplexityBot)가 이 페이지에 들어올 수 있는 비율. robots.txt 4xx → 1 / 5xx → 0 / 연결 실패 → na. **학습 봇(GPTBot, ClaudeBot) 차단은 감점 안 함** |
|                     | noindex 없음     | 7    | meta robots·googlebot 또는 `X-Robots-Tag`에 noindex·none이 있으면 0. 대소문자 무시. 결과 문구 맨 앞에 경고                                                                                                |
|                     | sitemap 존재     | 5    | robots.txt의 첫 `Sitemap:` 주소, 없으면 `/sitemap.xml`. 2xx이고 `<urlset>`·`<sitemapindex>`가 있으면 1. `.gz`는 2xx면 인정                                                                                |
|                     | llms.txt         | 참고 | 있음/없음만 표시                                                                                                                                                                                          |
| 메타·기본 태그 (15) | title            | 5    | 비어 있지 않으면 1 (길이 기준 없음). svg 안 title 제외                                                                                                                                                    |
|                     | meta description | 5    | 비어 있지 않으면 1. name 대소문자 무시                                                                                                                                                                    |
|                     | canonical        | 3    | `<link rel="canonical" href>` 있으면 1                                                                                                                                                                    |
|                     | 리다이렉트 단계  | 2    | 0~1번 → 1 / 2번 → 0.5 / 3번 이상 → 0                                                                                                                                                                      |
| JSON-LD (15)        | 존재             | 8    | `script[type=application/ld+json]` 있으면 1                                                                                                                                                               |
|                     | 문법 유효        | 4    | 정상 개수 ÷ 전체. JSON-LD 없으면 na                                                                                                                                                                       |
|                     | @type            | 3    | `@graph`·배열 포함 어디든 `@type` 있으면 1. JSON-LD 없으면 na                                                                                                                                             |
| 문서 구조 (15)      | H1 하나          | 5    | 1개 → 1 / 2개 이상 → 0.5 / 0개 → 0                                                                                                                                                                        |
|                     | 제목 계층 순서   | 4    | 단계 건너뜀 0번 → 1 / 1~2번 → 0.5 / 3번 이상 → 0. 제목 없으면 na                                                                                                                                          |
|                     | 내부 링크        | 6    | 같은 사이트(www 무시)의 다른 페이지 링크 5개 이상 → 1 / 1~4개 → 0.5 / 0 → 0                                                                                                                               |
| 이미지 (10)         | alt 속성         | 10   | alt 있는 비율 (`alt=""`도 인정). 이미지 없으면 na                                                                                                                                                         |
| 신뢰 신호 (10)      | 소개 링크        | 4    | href·글자에 about·company·소개·회사 → 1 (다른 사이트 링크도 인정)                                                                                                                                         |
|                     | 연락처           | 3    | `tel:`·`mailto:` 또는 contact·연락처·문의 링크 → 1                                                                                                                                                        |
|                     | 브랜드명 일관성  | 3    | `og:site_name`이 title에 포함 → 1 / site_name은 있는데 불포함 → 0.5 / 없음 → 0                                                                                                                            |
|                     | 콘텐츠 적합성    | 참고 | 항상 na ("사람이 직접 확인")                                                                                                                                                                              |
| 성능 (10)           | 실사용자 속도 (Core Web Vitals) | 10   | **v1.1부터 실제 사용자 데이터(CrUX)로 채점** (2026-12-22 결정). PageSpeed 응답의 모바일 `loadingExperience`(이 페이지), 없으면 `originLoadingExperience`(사이트 전체). 지표별 `category`: 좋음(FAST) 1 / 개선 필요(AVERAGE) 0.5 / 나쁨(SLOW) 0, LCP·INP·CLS 평균. INP 없으면 LCP·CLS만, LCP·CLS 중 하나라도 없으면 평가 불가(PSI 문서 규칙) → na. Lighthouse 점수는 감지값에 참고로만. 키 없음·429·45초 초과 → na. 0.5는 자체 기준 |

참고 사실 (출처):

- robots meta·`X-Robots-Tag`: https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
- robots.txt 해석: https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt
  - 4xx는 제한 없음, 5xx는 크롤링 중단.
  - 봇 이름이 맞는 그룹만 쓰고 없으면 `*`. 같은 이름 그룹은 합침.
  - 긴 규칙이 이기고, 같은 길이면 Allow. `*`·`$` 지원, 500KiB 제한.
- 네이버 검색로봇 `Yeti`: https://searchadvisor.naver.com/guide/seo-basic-robots — robots.txt 토큰은 `User-agent: Yeti`, robots.txt 규칙을 준수하고 파일이 없으면 전부 수집 허용으로 간주
- AI 봇: https://developers.openai.com/api/docs/bots, support.claude.com 문서 8896518, https://docs.perplexity.ai/guides/bots, Google common crawlers
- 성능을 실사용자 데이터로 바꾼 근거: "Core Web Vitals are used by our ranking systems" (https://developers.google.com/search/docs/appearance/page-experience), Core Web Vitals는 "measure real-world user experience" (https://developers.google.com/search/docs/appearance/core-web-vitals). PSI의 실험실 데이터는 디버깅용, 실사용 데이터가 실제 경험 (https://developers.google.com/speed/docs/insights/v5/about)
  - **미확인:** LCP·CLS의 지표 키 이름은 공식 목록에서 못 찾아 `LARGEST_CONTENTFUL_PAINT*`·`CUMULATIVE_LAYOUT_SHIFT*` 앞부분으로 찾는다. `INTERACTION_TO_NEXT_PAINT`는 문서 예제에서 확인. 실제 API 응답으로는 아직 검증 못 함(키 없음, 429). 가짜 응답 6가지로만 확인
- PageSpeed: https://developers.google.com/speed/docs/insights/rest/v5/pagespeedapi/runpagespeed
  - `strategy` 기본값은 desktop이라 mobile을 명시. `category`가 없으면 performance만.
  - 점수는 `lighthouseResult.categories.performance.score`(0~1). **키 없이 호출하면 429.**
- 점수 구간(문구용): https://developer.chrome.com/docs/lighthouse/performance/performance-scoring — 90+ 좋음 / 50~89 개선 필요 / 49 이하 나쁨

## 5. 엔진 (구현됨, `lib/engine.ts`)

- 상태: ratio 1 → pass, 0과 1 사이 → partial, 0 → fail, null → na. 소수 첫째 자리 반올림.
- 영역 `pct` = 영역 점수 합 ÷ 영역 max 합 × 100 (na·참고 항목 제외). 항목이 모두 na면 `null` → 화면에 `-`.
- 총점 = 전체 점수 합 ÷ 전체 max 합 × 100. 모두 na면 0 (shortcut).
- **`/api/check`의 총점에는 성능이 빠져 있다** (성능 API 분리 때문). 6단계에서 총점을 저장할 때 두 결과를 합쳐 다시 계산할 것.
- RUBRIC에 없는 code, 0~1 밖의 ratio, 배점 합계 ≠ 100은 개발자 실수라 `throw`.
- 엔진별 준비도(`engines`): 꼬리표가 붙은 채점 항목 중 na가 아닌 것만 모아 점수 합 ÷ 배점 합. 항목의 `engineRatio`에 그 엔진 값이 있으면 그것을 쓴다. 꼬리표: JSON-LD 3개·PageSpeed는 구글만, 참고 항목은 없음, 나머지는 공통. 성능은 화면에서 도착한 뒤 구글 쪽에 더한다.
- Report에는 기준 버전·날짜, `loadMs`(메인 HTML 가져오기 시간), `finalUrl`, `jsRendered`가 들어간다.

## 6. API 흐름과 주의점

`/api/check` 흐름: URL 검증 → 메인 HTML(10초, 5MB, 리다이렉트 5번) → robots.txt·llms.txt 동시에 → sitemap → 채점 → JSON.
`/api/pagespeed`: URL 검증 → PageSpeed(45초). 화면은 `/api/check` 결과의 최종 주소로 호출한다(가져오기 실패 사이트에 API 사용량을 쓰지 않음).

- HTML 파싱은 서버에서 cheerio로 한다 (브라우저는 CORS 때문에 다른 사이트를 못 가져옴).
- **SSRF 방어:**
  - http/https만 허용하고, 아이디·비밀번호가 든 URL은 거절.
  - DNS로 바꾼 IP 전부를 내부 대역(사설망·루프백·링크로컬·CGNAT·멀티캐스트, IPv4-mapped IPv6 포함)과 대조.
  - 리다이렉트 목적지와 robots.txt의 Sitemap 주소도 다시 검증.
- 부가 파일(robots·sitemap·llms)은 5초 제한, 앞 512KB만 읽는다. 404·5xx는 에러가 아니라 상태 코드로 판정.
- 401·403·429면 "사이트가 자동 검사를 막고 있어 확인할 수 없습니다" 안내 (NYT·쿠팡 등).
- 에러: 사용자·외부 문제는 `CheckError`(400/502/504) + 메시지. 그 밖은 500 + 일반 문구, 서버 로그에만 상세.
- POST라 Cache Components에서도 캐시되지 않는다 (`node_modules/next/dist/docs/app/getting-started/route-handlers.md`).
- XSS: React 기본 렌더(이스케이프)만 쓰고 `dangerouslySetInnerHTML` 금지.
- PageSpeed 키는 서버 환경변수 `PAGESPEED_API_KEY`로만 둔다. `NEXT_PUBLIC_`을 붙이지 않아 브라우저로 나가지 않는다. 키 값은 로그에 남기지 않는다.

## 7. 개인정보·집계 공개 설계 (6단계 이후)

법률 자문이 아닌 일반 설계안이다. 실제 운영 전에 처리방침과 함께 전문가 검토가 필요하다.

- 동의서 필수 4항목: 수집·이용 목적, 수집 항목, 보유·이용 기간, 동의 거부권과 거부 시 불이익.
- 마케팅 수신은 별도 선택 동의로 분리한다. 통계 목적을 필수에 넣어도 되는지는 확인이 필요하다.
- 최소 수집: 이메일은 결과를 메일로 보낼 때만 필요하다. 회사명은 목적이 없으면 받지 않는다.
- 저장은 두 테이블로 분리한다.
  - `leads`: id, diagnosis_id, email(암호화 권장), consent_version, consent_privacy, consent_marketing, consented_at, delete_after
  - `diagnoses`: domain, 영역별 점수, 총점(성능 포함해 재계산), rubric 버전, 시각
- 보유 기간이 지난 행은 정기 작업으로 삭제하고, 삭제 요청 처리 경로를 만든다. 개인정보처리방침 페이지가 필요하다.
- 공개 화면은 `diagnoses` 집계만 읽는다. 개별 사이트, 도메인, 회사명, 이메일은 공개하지 않는다.
- 공개 항목: 누적 진단 수, 영역별 평균, 점수 분포(10점 단위), 많이 빠진 항목 TOP N.
- 안전장치: 최소 건수 미만이면 비공개, 기준 버전별 분리 집계, 같은 도메인은 최신 1건만 집계, 하루 한 번 계산해서 저장. 도메인을 해시한다고 익명이 되지는 않는다.
- 원본 HTML은 저장하지 않는다.
- 화면의 동의 체크박스 자리는 `Checker.tsx`에 주석으로만 있다.

## 8. 진행 상황

| 단계 | 내용                                                         | 상태    |
| ---- | ------------------------------------------------------------ | ------- |
| 1    | rubric + types                                               | ✅      |
| 2    | 채점 엔진 + title·description (손계산 검증)                  | ✅      |
| 3    | URL 검증 + HTML 가져오기 + `/api/check`                      | ✅      |
| 4-1  | HTML 채점자 13개 + 콘텐츠 적합성(참고)                       | ✅      |
| 4-2  | robots.txt·봇 허용·sitemap·llms.txt                          | ✅      |
| 4-3  | 모바일 PageSpeed (별도 API)                                  | ✅      |
| 5    | 화면 (입력 폼, ○△✕, 기호 설명, JS 페이지 안내, 봇 차단 안내) | ✅      |
| 6    | DB, 동의 저장, 집계 페이지, 처리방침, 2차 `axis` 태그        | ⬜ 이후 |

**공개 전에 반드시 할 것** (코드에 `shortcut:` 주석으로 남김):

- DNS rebinding 방어. undici dispatcher의 `connect.lookup`에서 같은 내부 IP 검사를 할 것 (`lib/validateUrl.ts`).
- IP별 하루 호출 제한. `/api/check`와 `/api/pagespeed` 모두 해당. `/api/pagespeed`는 누구나 호출해 API 키 사용량을 쓸 수 있다.
- 포트 제한 없음.

**알려진 한계** (`shortcut:` 주석):

- 모든 항목이 na면 총점 0 (`lib/engine.ts`).
- `X-Robots-Tag: otherbot: nofollow, noindex`처럼 봇 이름 뒤에 규칙이 여럿이면, 두 번째 규칙부터 모든 봇 대상으로 본다 (`lib/checks/crawl.ts`).
- `.gz` 사이트맵은 압축을 풀지 않는다 (`lib/checks/crawl.ts`).
- robots.txt 경로의 %인코딩 정규화를 하지 않는다 (`lib/robots.ts`).
- 사이트맵은 첫 번째 주소만 확인한다. EUC-KR 처리는 가짜 응답으로만 검증했다.

## 9. 참고 사이트에서 가져온 것

- soijeong: 서버 채점, 항목별 근거(감지값), 기준 버전·날짜 표시, 항목 상태 4종(pass/partial/fail/na, na는 분모 제외), 판정 템플릿, 일일 호출 제한, 출력 이스케이프. 이 구조를 따라간다.
- geo.masstige.biz: 업종 벤치마크가 코드에 고정값으로 박혀 있고, AI 엔진 시뮬레이션은 추정 문장이며, 개선 시 상승 점수도 고정 숫자다. 이 방식은 따라 하지 않는다.
