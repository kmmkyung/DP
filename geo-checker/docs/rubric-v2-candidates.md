# 채점 기준 v2 후보표 (초안)

- 작성: 2026-12-22. **2장 배점안 그대로 v2로 구현함 (2026-12-22).** 현재 채점표는 CLAUDE.md 4장. 구현하며 바뀐 점: 주소 통일은 반대 주소가 따로 열려도 canonical이 최종 주소를 가리키면 통일로 인정(구글: canonical도 강한 신호).
- 후보 출처: 이프론트 무료진단 공개 항목, 경쟁사 "네이버 대응" 발표, 이 프로젝트에서 확인한 구멍(nosnippet).
- 원칙: **공식 문서로 근거가 확인되고 밖에서 기계로 잴 수 있는 것만 점수에 넣는다.** 근거는 있지만 밖에서 일부만 보이는 것은 참고 항목, 근거가 없거나 추정이면 넣지 않는다.
- 아래 인용은 2026-12-22에 원문을 직접 받아 확인했다.

## 1. 후보별 판정

| # | 후보 | 판정 | 근거 (공식 문서) | 잴 수 있나 |
|---|---|---|---|---|
| 1 | 네이버 Yeti 허용 | **v1에 이미 반영** | "네이버 검색로봇의 이름(User-Agent)은 Yeti 입니다" — [seo-basic-intro](https://searchadvisor.naver.com/guide/seo-basic-intro) | robots.txt |
| 2 | nosnippet·max-snippet 없음 | **채점** (크롤링) | "nosnippet and max-snippet also give you the option to prevent your content from being used as a direct input for AI Overviews and AI Mode" — [gen-ai-controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls) (2026-11-24) | meta robots·googlebot, X-Robots-Tag |
| 3 | 오픈그래프 3종 (og:title·description·image) | **채점** (메타) | 네이버: "검색 노출에 사용되는 제목은 검색엔진이 이 태그 및 아래 오픈그래프 태그 등에 지정해주신 내용을 포함해 … 결정합니다" — [markup-content](https://searchadvisor.naver.com/guide/markup-content) | 있는지만. "사람이 고른 문장인가"는 못 잼 |
| 4 | 모바일 viewport | **채점** (메타) | 네이버 [markup-mobile](https://searchadvisor.naver.com/guide/markup-mobile)의 반응형 웹 예시 `<meta name="viewport" content="width=device-width">`. 구글: "Google uses the mobile version of a site's content … for indexing and ranking" — [mobile-first indexing](https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing) | viewport 태그 존재. 실제 화면 품질은 성능(PageSpeed 모바일)이 일부 반영 |
| 5 | 기본 주소 통일 (http→https, www) | **채점** (메타) | "Redirects: A strong signal that the target of the redirect should become canonical", "Google prefers HTTPS pages over equivalent HTTP pages as canonical" — [canonicalization](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) (2026-07-10) | http·www 반대 주소를 요청해 같은 최종 주소로 가는지. 요청 2번 추가 |
| 6 | Organization JSON-LD | **채점** (JSON-LD) | [Organization 구조화 데이터](https://developers.google.com/search/docs/appearance/structured-data/organization) (2026-09-08). 필수 속성은 없음 ("There are no required properties") | `@type: Organization` 계열 존재 |
| 7 | 네이버 연관 채널 (sameAs) | **채점** (신뢰) | "사이트의 루트 페이지에 기입된 구조화 데이터", 인식 채널 "네이버 블로그, 스마트스토어, 지식iN, 치지직, 클립" — [structured-data-channel](https://searchadvisor.naver.com/guide/structured-data-channel) | 루트 페이지 JSON-LD `sameAs`에 위 도메인. **플레이스는 공식 목록에서 못 찾음** |
| 8 | RSS 피드 | 참고 | 네이버 웹마스터도구가 RSS 제출을 받는다. 조건: 같은 도메인, item 1개 이상, 10MB 미만 — [request-feed](https://searchadvisor.naver.com/guide/request-feed) | `<link rel="alternate" type="application/rss+xml">`. 회사 소개 사이트는 글이 없어 RSS가 없는 게 정상일 수 있어 점수에서 뺌 |
| 9 | 서치어드바이저 소유확인 | 참고 | "meta 태그를 활용하는 방법 혹은 HTML 파일 업로드" — [seo-basic-intro](https://searchadvisor.naver.com/guide/seo-basic-intro) | meta 방식만 보임. 파일 방식이면 등록했어도 "없음"으로 나와 점수에 넣으면 안 됨. **meta 이름(`naver-site-verification`)은 공식 원문에서 아직 확인 못 함** |
| 10 | 네이버 nosourceinfo | 참고 | "nosourceinfo를 사용하는 경우, 해당 사이트에 대해 AI로 자동 생성된 출처설명이 제공되지 않습니다" — [markup-structure](https://searchadvisor.naver.com/guide/markup-structure) | meta robots. 사이트 주인의 선택이라 감점하지 않고 표시만 |
| 11 | 작성일·수정일 | 참고 | "specify the datePublished and/or dateModified fields" — [publication-dates](https://developers.google.com/search/docs/appearance/publication-dates) | JSON-LD. 첫 화면(회사 소개)에는 없는 게 보통이라 점수에서 뺌 |
| 12 | 없는 주소의 404 처리 | 참고 | 200으로 빈 페이지·오류 문구를 주면 Search Console에 soft 404로 나옴 — [HTTP status codes](https://developers.google.com/crawling/docs/troubleshooting/http-status-codes) (2026-02-04) | 임의 주소를 요청해 404인지. 요청 1번 추가. SPA는 200이 흔해 추정 섞임 |
| 13 | Breadcrumb JSON-LD | 제외 (보류) | [breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)는 하위 페이지용. 첫 화면만 보는 검사기와 안 맞음 | — |
| 14 | FAQ 스키마 | **제외** | FAQ 리치 결과는 더 이상 검색에 안 나옴 ("The FAQ rich result feature is no longer shown in Google Search results") — [Search Central 업데이트](https://developers.google.com/search/updates) | — |
| 15 | 이미지 크기 지정·지연로딩, 렌더링 차단 스크립트 | 제외 | 모바일 PageSpeed(Lighthouse) 점수에 이미 들어감. 따로 채점하면 이중 감점 | — |
| 16 | 질문형 소제목·정의형 문장·답변 길이 문단 | 제외 | 공식 기준 없음. 구글: AI 기능에 특별한 요건 없음 — [ai-features](https://developers.google.com/search/docs/appearance/ai-features) | 추정 |
| 17 | AI 크롤러 정책 명시, 최신성 신호 | 제외 | 공식 기준 없음 | 추정 |
| 18 | llms.txt·llms-full.txt | 참고 유지 | "Google Search ignores them" — [ai-features](https://developers.google.com/search/docs/appearance/ai-features) | — |
| 19 | main·article 본문 구분 | 보류 | 검색 공식 문서에서 근거를 아직 찾아보지 않음 | 태그 존재 |

## 2. 배점안 (v1 → v2 제안)

합계 100 유지. 새 항목 자리는 기존 항목에서 조금씩 덜어 만든다. **숫자는 제안이며 형님 결정 필요.**

| 영역 | v1 | v2 제안 | 바뀌는 항목 |
|---|---|---|---|
| 크롤링·접근 | 25 | 25 | robots 3 / 봇 허용 10 (5개) / noindex 없음 7→**6** / **nosnippet 없음 2 (신규)** / sitemap 5→**4** · 참고: llms.txt, RSS, 소유확인, nosourceinfo, 404 처리 |
| 메타·기본 태그 | 15 | **20** | title 5→**4** / description 5→**4** / canonical 3 / 리다이렉트 2 / **오픈그래프 3 (신규)** / **viewport 2 (신규)** / **주소 통일 2 (신규)** |
| JSON-LD | 15 | 15 | 존재 8 / 문법 4→**3** / @type 3→**2** / **Organization 2 (신규)** · 참고: 작성일·수정일 |
| 문서 구조 | 15 | **12** | H1 5→**4** / 제목 순서 4→**3** / 내부 링크 6→**5** |
| 이미지 | 10 | **8** | alt 10→**8** |
| 신뢰 신호 | 10 | 10 | 소개 4→**3** / 연락처 3 / 브랜드명 3→**2** / **네이버 연관 채널 2 (신규)** |
| 성능 | 10 | 10 | 변화 없음 |
| **합계** | 100 | **100** | |

## 3. 엔진별 인용 준비도 (표시만, 점수 없음)

이미 모으는 결과를 엔진별로 다시 묶어 한 줄씩 보여 준다. 새 요청이나 새 점수는 없다.

| 엔진 | 막히는 조건 | 근거 |
|---|---|---|
| ChatGPT 검색 | OAI-SearchBot 차단 | developers.openai.com/api/docs/bots |
| Claude | Claude-SearchBot 차단 | support.claude.com 8896518 |
| Perplexity | PerplexityBot 차단 | docs.perplexity.ai/guides/bots |
| 구글 AI Overviews·AI Mode | Googlebot 차단, noindex, nosnippet·max-snippet | [gen-ai-controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls) |
| Gemini 등 구글의 다른 생성형 AI | 위 조건 + Google-Extended 차단 ("grounding on other Google generative AI products") | 같은 문서 |
| 네이버 (검색·AI 브리핑) | Yeti 차단, noindex | [seo-basic-robots](https://searchadvisor.naver.com/guide/seo-basic-robots), [markup-structure](https://searchadvisor.naver.com/guide/markup-structure) |

- 밖에서 못 보는 것: 구글 Search Console의 생성형 AI 제외 설정, 네이버 AI 브리핑의 문서 선정 기준. 화면에 "확인 불가"로 적는다.
- 네이버 AI 브리핑 전용 크롤러는 공식 문서에서 찾지 못했다.

## 4. 남은 결정

1. 위 배점안 확정 여부 (숫자 조정 포함)
2. 주소 통일(5번)·404 처리(12번)는 사이트에 요청을 2~3번 더 보낸다. 검사 시간과 SSRF 검증 경로가 늘어난다.
3. ~~네이버·구글 구분~~ → **꼬리표 방식으로 결정·구현함 (2026-12-22, v1 항목 기준).** v2 신규 항목도 꼬리표를 붙인다: nosnippet·Organization은 구글, 네이버 연관 채널은 네이버, 오픈그래프·viewport·주소 통일은 공통. GEO·SEO·AEO 3축도 같은 꼬리표 방식으로 붙일지는 미정
4. 소유확인 meta 이름 공식 확인 (9번)
