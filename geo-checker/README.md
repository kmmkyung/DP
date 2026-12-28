# GEO/SEO 검사

URL을 입력하면 검색엔진과 AI 크롤러(ChatGPT·Claude 등) 관점에서 페이지를 진단하는 웹페이지입니다.
결과는 7개 영역과 검색엔진별 준비도(네이버·구글)를 ○ △ ✕로 보여줍니다.

## 무엇을 검사하나

| 영역 | 배점 | 보는 것 |
|---|---|---|
| 크롤링·접근 | 25 | robots.txt, 검색 봇 5개 허용 여부(네이버 Yeti 포함), noindex, nosnippet, sitemap (llms.txt·RSS·404 응답·네이버 소유확인·네이버 AI 출처설명은 참고) |
| 메타·기본 태그 | 20 | title, meta description, canonical, 리다이렉트 단계, 오픈그래프, 모바일 viewport, 기본 주소 통일(https·www) |
| JSON-LD | 15 | 존재, 문법, `@type`, Organization (작성일·수정일은 참고. Microdata·RDFa는 인정하지 않음) |
| 문서 구조 | 12 | H1 개수, 제목 계층 순서, 내부 링크 |
| 이미지 | 8 | alt 속성 비율 |
| 신뢰 신호 | 10 | 소개 페이지 링크, 연락처, 브랜드명 일관성, 네이버 연관 채널 |
| 성능 | 10 | 실제 사용자 속도 (모바일 Core Web Vitals: LCP·INP·CLS). 방문자가 적어 데이터가 없으면 `-` |

- 영역 아래에 **검색엔진별 준비도**(네이버·구글)를 따로 보여 줍니다. 해당 엔진에 관련된 항목만 모아 계산하고, 공통 항목은 양쪽에 들어갑니다. 총점에는 영향이 없습니다.
- 영역·엔진 줄을 누르면 해당 항목과 고칠 방법이 펼쳐집니다.
- 판정 기준: ○ 80점 이상 / △ 40~79점 / ✕ 40점 미만 / `-` 검사 안 함
- 검사 대상이 없는 항목(예: 이미지가 없는 페이지의 alt)은 점수 계산에서 빠집니다.
- 항목별 채점 규칙과 근거는 `lib/rubric.ts`와 `lib/checks/`에 있습니다. 채점 기준 버전은 v2(2026-12-22)입니다.

### 검사 방식

- 서버가 페이지를 가져와 [cheerio](https://cheerio.js.org)로 읽습니다. 브라우저는 CORS 때문에 다른 사이트의 HTML을 직접 가져올 수 없습니다.
- **JavaScript는 실행하지 않습니다.** 주요 AI 크롤러가 JS를 실행하지 않기 때문에, 그들이 보는 화면 그대로 검사합니다. 근거: [Vercel, The rise of the AI crawler (2024-12)](https://vercel.com/blog/the-rise-of-the-ai-crawler). 내용을 JS로 그리는 페이지는 결과 화면에 안내 문구가 나옵니다.
- 성능은 10~45초가 걸려서 따로 요청합니다. 다른 영역이 먼저 나오고, 성능은 나중에 채워집니다.

## 실행

Node.js 24에서 개발했습니다.

```bash
npm install
npm run dev
```

http://localhost:3000 을 엽니다.

### PageSpeed API 키 (성능 영역)

키 없이 호출하면 사용량 초과(429)가 나서 성능이 `-`로 나옵니다. 키가 없어도 나머지 영역은 정상으로 검사됩니다.

1. [Google Cloud Console](https://console.cloud.google.com)에서 **PageSpeed Insights API**를 사용 설정합니다.
2. API 키를 만들고, API 제한사항을 PageSpeed Insights API로만 겁니다.
3. 프로젝트 루트에 `.env.local`을 만들고 키를 넣습니다.

```
PAGESPEED_API_KEY=발급받은키
```

`.env*` 파일은 `.gitignore`에 들어 있습니다. 변수 이름에 `NEXT_PUBLIC_`이 없어서 키가 브라우저로 나가지 않습니다.

## API

| 경로 | 요청 | 응답 |
|---|---|---|
| `POST /api/check` | `{ "url": "https://example.com" }` | `Report` (`types/result.ts`): 영역별·항목별 점수와 근거, 검색엔진별 준비도(`engines`: 네이버·구글). 성능은 na |
| `POST /api/pagespeed` | `{ "url": "https://example.com/" }` | 성능 항목 하나 (`CheckResult`) |

실패하면 `{ "error": "메시지" }`와 함께 상태 코드가 옵니다.

| 상태 코드 | 원인 |
|---|---|
| 400 | 입력 오류, 내부 주소 |
| 502 | 상대 사이트 오류, 봇 차단 |
| 504 | 10초 초과 |
| 500 | 서버 오류 |

## 폴더 구조

```
app/
  page.tsx                 검사 화면
  layout.tsx               공통 틀, 페이지 제목
  api/check/route.ts       검사 API (성능 제외)
  api/pagespeed/route.ts   성능 API
components/Checker.tsx     입력 폼 + 결과 (클라이언트 컴포넌트)
lib/
  validateUrl.ts           주소 검사 (SSRF 방어)
  fetchHtml.ts             페이지·부가 파일 가져오기 (시간·크기·리다이렉트 제한)
  robots.ts                robots.txt 해석 (구글 방식)
  pagespeed.ts             PageSpeed Insights API
  engine.ts                점수 계산 (ratio × 배점, 영역·총점 집계)
  rubric.ts                채점표
  checks/                  항목별 검사 함수 (crawl·meta·schema·structure·image·trust·naver)
types/result.ts            타입
docs/
  report.md                진행 보고서
  test-checklist.md        검사 목록 (기대 결과, 확인 여부)
  rubric-v2-candidates.md  채점 기준 v2 검토 근거
```

## 안전장치

- **내부 주소 차단 (SSRF 방어)**
  - http/https 주소만 받습니다.
  - 도메인을 실제 IP로 바꿔서 내부 대역(사설망, 루프백, 클라우드 메타데이터 등)이면 거절합니다.
  - 리다이렉트할 때마다, 그리고 robots.txt에 적힌 사이트맵 주소도 다시 검사합니다.
- **가져오기 제한**
  - 메인 페이지: 10초, 5MB, 리다이렉트 최대 5번
  - 부가 요청(robots.txt, sitemap, llms.txt, 주소 통일 확인용 http·www 주소, 404 확인용 없는 주소): 5초, 앞 512KB만 읽음
- **원본 보관 안 함:** 가져온 HTML은 저장하지 않습니다.

## 한계와 공개 전 할 일

- 공개 서비스로 운영하기 전에 아래 세 가지가 필요합니다.
  - **DNS rebinding 방어** (`lib/validateUrl.ts`에 `shortcut:` 주석)
  - **IP별 호출 제한** (`app/api/pagespeed/route.ts`에 `shortcut:` 주석)
  - **포트 제한** (아직 없음. 지금은 `http://site.com:8080`처럼 아무 포트나 허용)
- 봇 차단이 있는 사이트(예: 401·403 응답)는 검사할 수 없습니다.
- 추정에 기대는 부분이 있습니다.
  - JS로 그리는 페이지인지는 글자 수와 태그로 추정합니다.
  - 소개·연락처 링크는 키워드로 찾습니다.
- AI 크롤러 정보는 2024년 조사와 각 회사 문서 기준이라 바뀔 수 있습니다.
- 개인정보 동의, DB 저장, 집계 페이지는 아직 없습니다(다음 단계).
- 배포 방식은 아직 정하지 않았습니다. 기존 MariaDB 서버에 함께 올리는 방법과 Vercel 같은 서버리스를 검토 중입니다.
