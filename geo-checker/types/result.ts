/** @format */

// 채점 영역 7개 (크롤링·메타·JSON-LD·문서 구조·이미지·신뢰·성능)
export type AreaCode =
  | "crawl"
  | "meta"
  | "schema"
  | "structure"
  | "image"
  | "trust"
  | "perf";
// 엔진별 보기 꼬리표. 채점은 영역 하나로 하고, 화면에서 꼬리표 붙은 항목만 모아 엔진별 비율을 따로 보여 준다
export type Engine = "naver" | "google";
// scored = 점수 반영, ref = 참고 항목(감지값만 표시)
export type ItemKind = "scored" | "ref";
// ratio 1 = pass, 0~1 사이 = partial, 0 = fail, null = na
export type ItemState = "pass" | "partial" | "fail" | "na";

// 검사 함수가 돌려주는 값
export interface CheckResult {
  code: string;
  ratio: number | null; // 0~1, null = 해당 없음
  detected: string;
  message: string;
  fix: string;
  // 항목 하나가 엔진마다 결과가 다를 때만 쓴다 (예: 봇 허용은 Yeti·Googlebot을 따로 본다). 없으면 ratio를 그대로 쓴다
  engineRatio?: Partial<Record<Engine, number | null>>;
}

// 엔진이 CheckResult에 RUBRIC 정보(영역·배점)와 점수·판정을 붙인 항목 1개
export interface ResultItem {
  code: string;
  area: AreaCode;
  title: string;
  kind: ItemKind;
  engines: Engine[];
  max: number;
  score: number;
  state: ItemState;
  detected: string;
  message: string;
  fix: string;
}

// 영역 1개의 점수 합계와 비율 (na 항목은 제외)
export interface AreaResult {
  area: AreaCode;
  title: string;
  score: number;
  max: number;
  pct: number | null;
}

// 엔진 1개의 준비도. 해당 꼬리표가 붙은 채점 항목만 모은다 (na 제외). 총점과 따로 계산하며 총점에는 영향 없음
export interface EngineResult {
  engine: Engine;
  title: string;
  score: number;
  max: number;
  pct: number | null;
  // 이 엔진에 걸린 채점 항목과 엔진 기준 판정 (화면에서 펼쳐 볼 때 씀). 제목·고칠 방법은 items에서 code로 찾는다
  items: { code: string; state: ItemState }[];
}

// API가 돌려주는 최종 결과 (총점·영역별·항목별)
export interface Report {
  url: string;
  finalUrl: string;
  rubric: {version: string; date: string};
  total: number;
  areas: AreaResult[];
  engines: EngineResult[];
  items: ResultItem[];
  loadMs: number;
  jsRendered: boolean; // JS로 그리는 페이지로 추정되면 true (화면 안내용, 점수와 무관)
}
