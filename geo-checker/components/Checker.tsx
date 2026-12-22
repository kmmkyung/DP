'use client';

import { useRef, useState } from 'react';
import type { AreaResult, CheckResult, EngineResult, ItemState, Report, ResultItem } from '@/types/result';

type Mark = 'good' | 'mid' | 'bad' | 'none';

// 5단계 결정(B안): ○ 80 이상 / △ 40 이상 / ✕ 40 미만 / 검사 안 함(null) → -
// 항목 하나의 판정 → 같은 기호 (통과 ○ / 부분 △ / 실패 ✕ / 해당 없음 -)
const STATE_MARK: Record<ItemState, Mark> = { pass: 'good', partial: 'mid', fail: 'bad', na: 'none' };
// 펼친 목록에서 고칠 것을 위로: 실패 → 부분 → 해당 없음 → 통과
const STATE_ORDER: Record<ItemState, number> = { fail: 0, partial: 1, na: 2, pass: 3 };

function grade(pct: number | null): Mark {
  if (pct === null) return 'none';
  if (pct >= 80) return 'good';
  if (pct >= 40) return 'mid';
  return 'bad';
}

const MARKS: Record<Mark, { label: string; color: string; path: string }> = {
  good: { label: '양호', color: 'text-green-600', path: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15' },
  mid: { label: '보통', color: 'text-amber-500', path: 'M12 4.5 L20 19 H4 Z' },
  bad: { label: '미흡', color: 'text-red-600', path: 'M5.5 5.5 L18.5 18.5 M18.5 5.5 L5.5 18.5' },
  none: { label: '검사 안 함', color: 'text-zinc-400', path: 'M8 12 H16' },
};

// ○△✕ 글자는 글꼴마다 크기가 달라 보여서 같은 크기의 SVG로 그린다
function MarkIcon({ mark, size = 24 }: { mark: Mark; size?: number }) {
  const m = MARKS[mark];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={m.color}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={m.label}
    >
      <title>{m.label}</title>
      <path d={m.path} />
    </svg>
  );
}

// 서버(lib/engine.ts)와 같은 규칙: 1 통과, 0 실패, 그 사이 일부, null 해당 없음
function toState(ratio: number | null): ItemState {
  if (ratio === null) return 'na';
  if (ratio === 1) return 'pass';
  if (ratio === 0) return 'fail';
  return 'partial';
}

const perfPctOf = (p: CheckResult | null | undefined) => (typeof p?.ratio === 'number' ? p.ratio * 100 : null);

type Row = { item: ResultItem; state: ItemState; measuring: boolean };

// 영역·검색엔진 줄 하나. 누르면 항목 목록이 펼쳐진다 (<details>라 키보드·스크린리더로도 열림)
function AccordionRow({ title, mark, measuring, rows }: { title: string; mark: Mark; measuring: boolean; rows: Row[] }) {
  const scored = rows.filter((r) => r.item.kind === 'scored').sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
  const refs = rows.filter((r) => r.item.kind === 'ref');
  const todo = scored.filter((r) => r.state === 'fail' || r.state === 'partial').length;
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between py-3 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <span aria-hidden className="text-zinc-400 transition-transform group-open:rotate-90">›</span>
            {title}
            {!measuring && <span className="text-xs text-zinc-500">{todo ? `고칠 항목 ${todo}개` : '고칠 항목 없음'}</span>}
          </span>
          {measuring ? <span className="animate-pulse text-sm text-zinc-400">측정 중…</span> : <MarkIcon mark={mark} />}
        </summary>
        <ul className="mb-3 space-y-2 border-l border-zinc-200 pl-4 text-sm dark:border-zinc-800">
          {scored.map(({ item, state, measuring: m }) => (
            <li key={item.code} className="flex items-start gap-2">
              <span className="mt-0.5 w-7 shrink-0">
                {m ? <span className="text-xs text-zinc-400">…</span> : <MarkIcon mark={STATE_MARK[state]} size={16} />}
              </span>
              <span>
                {item.title}
                {m && <span className="block text-xs text-zinc-500">측정 중입니다.</span>}
                {!m && (state === 'fail' || state === 'partial') && item.fix && (
                  <span className="block text-xs text-zinc-500">{item.fix}</span>
                )}
                {!m && state === 'na' && <span className="block text-xs text-zinc-500">{item.message}</span>}
                {!m && item.area === 'perf' && item.detected && (
                  <span className="block text-xs text-zinc-500">{item.detected}</span>
                )}
              </span>
            </li>
          ))}
          {refs.map(({ item }) => (
            <li key={item.code} className="flex items-start gap-2">
              <span className="mt-0.5 w-7 shrink-0 whitespace-nowrap text-xs text-zinc-400">참고</span>
              <span>
                {item.title}
                <span className="block text-xs text-zinc-500">{item.detected || item.message}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export default function Checker() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [areas, setAreas] = useState<AreaResult[] | null>(null);
  const [checkedUrl, setCheckedUrl] = useState('');
  const [rubric, setRubric] = useState<Report['rubric'] | null>(null);
  const [jsRendered, setJsRendered] = useState(false);
  const [engines, setEngines] = useState<EngineResult[]>([]);
  const [items, setItems] = useState<ResultItem[]>([]);
  // 성능 결과: undefined = 측정 중, null = 요청 실패. 도착하면 성능 항목을 이 결과로 바꿔 보여 준다
  const [perf, setPerf] = useState<CheckResult | null | undefined>(undefined);
  // 성능 측정 중에 다른 주소를 검사하면 이전 결과가 늦게 도착해도 무시하기 위한 번호
  const runId = useRef(0);

  // 성능은 10~45초 걸려 따로 요청하고, 도착하면 성능 줄만 채운다
  async function loadPerf(finalUrl: string, id: number) {
    let r: CheckResult | null = null;
    try {
      const res = await fetch('/api/pagespeed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: finalUrl }),
      });
      if (res.ok) r = (await res.json()) as CheckResult;
    } catch {
      // 측정 실패는 "검사 안 함"(-)으로 표시
    }
    if (runId.current === id) setPerf(r);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = ++runId.current;
    setLoading(true);
    setError('');
    setAreas(null);
    setPerf(undefined);
    try {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? '검사하지 못했습니다.');
        return;
      }
      const report = data as Report;
      setAreas(report.areas);
      setCheckedUrl(report.finalUrl);
      setRubric(report.rubric);
      setJsRendered(report.jsRendered);
      setEngines(report.engines);
      setItems(report.items);
      loadPerf(report.finalUrl, id); // 기다리지 않음 → 다른 영역을 먼저 보여준다
    } catch {
      setError('서버에 연결할 수 없습니다.');
    } finally {
      setLoading(false);
    }
  }

  // 항목 목록. 성능 항목은 도착한 측정 결과로 바꿔 끼운다
  const merged: Row[] = items.map((item) => {
    if (item.area === 'perf' && perf !== undefined) {
      const ratio = perf?.ratio ?? null;
      return {
        item: { ...item, detected: perf?.detected ?? '', message: perf?.message ?? '성능을 측정하지 못했습니다.', fix: perf?.fix ?? '' },
        state: toState(ratio),
        measuring: false,
      };
    }
    return { item, state: item.state, measuring: item.area === 'perf' };
  });

  return (
    <div className="w-full max-w-xl">
      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="url" className="sr-only">검사할 주소</label>
        <input
          id="url"
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          className="flex-1 rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {loading ? '검사 중…' : '검사'}
        </button>
      </form>
      {/* 6단계: 개인정보 수집 동의 체크박스 자리 */}

      <p className="mt-2 text-sm text-zinc-500">
        AI 크롤러(ChatGPT·Claude 등)가 보는 것처럼 JavaScript를 실행하지 않고 검사합니다.
      </p>

      {error && (
        <p role="alert" className="mt-6 text-red-600">
          {error}
        </p>
      )}

      {areas && (
        <section className="mt-8" aria-live="polite">
          <h2 className="mb-3 text-sm text-zinc-500">{checkedUrl}</h2>
          {jsRendered && (
            <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
              이 페이지는 JavaScript로 내용을 그리는 것으로 보입니다. JavaScript를 실행하지 않는 AI 크롤러(ChatGPT·Claude 등)에게는
              내용이 거의 비어 보일 수 있어 점수가 낮게 나올 수 있습니다. 중요한 내용은 서버에서 그려서 보내는 것을 권장합니다.
            </p>
          )}
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {areas.map((a) => {
              const isPerf = a.area === 'perf';
              const rows = merged.filter((m) => m.item.area === a.area);
              return (
                <AccordionRow
                  key={a.area}
                  title={a.title}
                  measuring={isPerf && perf === undefined}
                  mark={grade(isPerf ? perfPctOf(perf) : a.pct)}
                  rows={rows}
                />
              );
            })}
          </ul>

          <h3 className="mt-8 mb-1 text-sm font-medium">검색엔진별 준비도</h3>
          <p className="mb-2 text-xs text-zinc-500">
            위 항목 중 해당 검색엔진에 관련된 것만 모아 본 결과입니다. 두 엔진에 공통인 항목은 양쪽에 함께 들어갑니다.
          </p>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {engines.map((e) => {
              // 성능은 따로 도착하므로 엔진별 비율에 나중에 더한다. 측정 못 했거나 데이터가 없으면 빼고 본다
              const perfRow = merged.find((m) => m.item.area === 'perf');
              const hasPerf = !!perfRow && perfRow.item.engines.includes(e.engine);
              let { score, max } = e;
              const pr = perf?.ratio;
              if (hasPerf && typeof pr === 'number') {
                score += pr * perfRow.item.max;
                max += perfRow.item.max;
              }
              const rows = e.items
                .map((row) => {
                  const m = merged.find((x) => x.item.code === row.code);
                  if (!m) return null;
                  // 성능은 화면에서 채운 판정을, 나머지는 엔진 기준 판정을 쓴다 (봇 허용은 엔진마다 다름)
                  return m.item.area === 'perf' ? m : { ...m, state: row.state };
                })
                .filter((r): r is Row => r !== null);
              return (
                <AccordionRow
                  key={e.engine}
                  title={e.title}
                  measuring={hasPerf && perf === undefined}
                  mark={grade(max > 0 ? (score / max) * 100 : null)}
                  rows={rows}
                />
              );
            })}
          </ul>

          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500" aria-label="기호 설명">
            {(
              [
                ['good', '80점 이상'],
                ['mid', '40~79점'],
                ['bad', '40점 미만'],
                ['none', '검사 안 함'],
              ] as const
            ).map(([mark, text]) => (
              <li key={mark} className="flex items-center gap-1">
                <MarkIcon mark={mark} size={14} />
                {text}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-500">
            펼친 목록의 기호: ○ 통과 · △ 일부 · ✕ 미흡 · - 해당 없음 / 측정 못 함
          </p>
          {rubric && (
            <p className="mt-2 text-xs text-zinc-400">
              채점 기준 {rubric.version} ({rubric.date})
            </p>
          )}
        </section>
      )}
    </div>
  );
}
