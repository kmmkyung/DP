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
}

// 엔진이 CheckResult에 RUBRIC 정보(영역·배점)와 점수·판정을 붙인 항목 1개
export interface ResultItem {
  code: string;
  area: AreaCode;
  title: string;
  kind: ItemKind;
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

// API가 돌려주는 최종 결과 (총점·영역별·항목별)
export interface Report {
  url: string;
  finalUrl: string;
  rubric: {version: string; date: string};
  total: number;
  areas: AreaResult[];
  items: ResultItem[];
  loadMs: number;
  jsRendered: boolean; // JS로 그리는 페이지로 추정되면 true (화면 안내용, 점수와 무관)
}
