import type { AreaCode, AreaResult, CheckResult, Engine, EngineResult, ItemState, Report, ResultItem } from '@/types/result';
import { AREA_TITLES, ENGINE_TITLES, RUBRIC, RUBRIC_DATE, RUBRIC_VERSION } from '@/lib/rubric';

// 소수 첫째 자리 반올림 (부동소수점 오차가 화면에 나오지 않게)
const round1 = (n: number) => Math.round(n * 10) / 10;

function toState(ratio: number | null): ItemState {
  if (ratio === null) return 'na';
  if (ratio === 1) return 'pass';
  if (ratio === 0) return 'fail';
  return 'partial';
}

export function buildReport(
  results: CheckResult[],
  info: { url: string; finalUrl: string; loadMs: number; jsRendered: boolean },
): Report {
  const byCode = new Map(results.map((r) => [r.code, r]));

  // 검사 함수 쪽 실수(오타 code, 범위 밖 ratio)는 개발자 실수이므로 바로 멈춘다
  for (const r of results) {
    if (!RUBRIC.some((i) => i.code === r.code)) throw new Error(`RUBRIC에 없는 code: ${r.code}`);
    const ratios = [r.ratio, ...Object.values(r.engineRatio ?? {})];
    if (ratios.some((v) => v != null && (v < 0 || v > 1))) {
      throw new Error(`ratio는 0~1이어야 합니다: ${r.code}`);
    }
  }

  const items: ResultItem[] = RUBRIC.map((rub) => {
    const r = byCode.get(rub.code);
    const ratio = r ? r.ratio : null; // 결과가 없으면 아직 검사하지 않은 항목 → na
    return {
      ...rub,
      score: rub.kind === 'scored' && ratio !== null ? round1(ratio * rub.max) : 0,
      state: toState(ratio),
      detected: r?.detected ?? '',
      message: r?.message ?? '아직 검사하지 않는 항목입니다.',
      fix: r?.fix ?? '',
    };
  });

  // 점수 계산에 들어가는 항목: 채점 항목이면서 na가 아닌 것 (na는 분모에서 제외)
  const counted = items.filter((i) => i.kind === 'scored' && i.state !== 'na');

  const areas: AreaResult[] = (Object.keys(AREA_TITLES) as AreaCode[]).map((area) => {
    const list = counted.filter((i) => i.area === area);
    const score = list.reduce((s, i) => s + i.score, 0);
    const max = list.reduce((s, i) => s + i.max, 0);
    return {
      area,
      title: AREA_TITLES[area],
      score: round1(score),
      max,
      pct: max > 0 ? round1((score / max) * 100) : null,
    };
  });

  // 엔진별 보기: 꼬리표 붙은 채점 항목만 모은다. 항목에 엔진별 결과(engineRatio)가 있으면 그것을 쓴다.
  // 총점·영역 점수와는 따로 계산하므로 공통 항목이 양쪽에 들어가도 두 번 세지 않는다
  const engines: EngineResult[] = (Object.keys(ENGINE_TITLES) as Engine[]).map((engine) => {
    let score = 0;
    let max = 0;
    const list: EngineResult['items'] = [];
    for (const rub of RUBRIC) {
      if (rub.kind !== 'scored' || !rub.engines.includes(engine)) continue;
      const r = byCode.get(rub.code);
      const ratio = !r ? null : r.engineRatio && engine in r.engineRatio ? (r.engineRatio[engine] ?? null) : r.ratio;
      list.push({ code: rub.code, state: toState(ratio) });
      if (ratio === null) continue;
      score += ratio * rub.max;
      max += rub.max;
    }
    return {
      engine,
      title: ENGINE_TITLES[engine],
      score: round1(score),
      max,
      pct: max > 0 ? round1((score / max) * 100) : null,
      items: list,
    };
  });

  const sumScore = counted.reduce((s, i) => s + i.score, 0);
  const sumMax = counted.reduce((s, i) => s + i.max, 0);

  return {
    url: info.url,
    finalUrl: info.finalUrl,
    rubric: { version: RUBRIC_VERSION, date: RUBRIC_DATE },
    // shortcut: 모든 항목이 na면 0점으로 둔다. 3단계에서 "채점 불가" 표시가 필요하면 null 허용으로 바꿀 것
    total: sumMax > 0 ? round1((sumScore / sumMax) * 100) : 0,
    areas,
    engines,
    items,
    loadMs: info.loadMs,
    jsRendered: info.jsRendered,
  };
}
