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
  // 성능 영역 점수: undefined = 측정 중, null = 측정 못 함
  const [perfPct, setPerfPct] = useState<number | null | undefined>(undefined);
  // 성능 측정 중에 다른 주소를 검사하면 이전 결과가 늦게 도착해도 무시하기 위한 번호
  const runId = useRef(0);

  // 성능은 10~45초 걸려 따로 요청하고, 도착하면 성능 줄만 채운다
  async function loadPerf(finalUrl: string, id: number) {
    let pct: number | null = null;
    try {
      const res = await fetch('/api/pagespeed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: finalUrl }),
      });
      const r = (await res.json()) as CheckResult;
      // 성능 영역은 항목이 하나라 영역 점수 = PageSpeed 점수 × 100
      if (res.ok && typeof r.ratio === 'number') pct = Math.round(r.ratio * 100);
    } catch {
      // 측정 실패는 "검사 안 함"(-)으로 표시
    }
    if (runId.current === id) setPerfPct(pct);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = ++runId.current;
    setLoading(true);
    setError('');
    setAreas(null);
    setPerfPct(undefined);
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
              if (isPerf && perfPct === undefined) {
                return (
                  <li key={a.area} className="flex items-center justify-between py-3">
                    <span>{a.title}</span>
                    <span className="animate-pulse text-sm text-zinc-400">측정 중…</span>
                  </li>
                );
              }
              return (
                <li key={a.area} className="flex items-center justify-between py-3">
                  <span>{a.title}</span>
                  <MarkIcon mark={grade(isPerf ? (perfPct ?? null) : a.pct)} />
                </li>
              );
            })}
          </ul>

          <h3 className="mt-8 mb-1 text-sm font-medium">검색엔진별 준비도</h3>
          <p className="mb-2 text-xs text-zinc-500">
            위 항목 중 해당 검색엔진에 관련된 것만 모아 본 결과입니다. 두 엔진에 공통인 항목은 양쪽에 함께 들어갑니다.
          </p>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {engines.map((e) => {
              // 성능은 따로 도착하므로 엔진별 비율에 나중에 더한다. 측정 못 했으면 성능은 빼고 본다
              const perf = items.find((i) => i.area === 'perf');
              const hasPerf = !!perf && perf.engines.includes(e.engine) && perf.max > 0;
              const measuring = hasPerf && perfPct === undefined;
              let { score, max } = e;
              if (hasPerf && typeof perfPct === 'number') {
                score += (perfPct / 100) * perf.max;
                max += perf.max;
              }
              const rows = e.items
                .map((row) => {
                  const item = items.find((i) => i.code === row.code);
                  let state = row.state;
                  if (item?.area === 'perf' && perfPct !== undefined) {
                    // 서버 판정과 같은 규칙: 만점만 통과, 0은 실패, 그 사이는 부분
                    state = perfPct === null ? 'na' : perfPct === 100 ? 'pass' : perfPct > 0 ? 'partial' : 'fail';
                  }
                  return item ? { item, state } : null;
                })
                .filter((r): r is { item: ResultItem; state: ItemState } => r !== null)
                .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
              const todo = rows.filter((r) => r.state === 'fail' || r.state === 'partial').length;
              return (
                <li key={e.engine}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between py-3 [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="text-zinc-400 transition-transform group-open:rotate-90">›</span>
                        {e.title}
                        <span className="text-xs text-zinc-500">{todo ? `고칠 항목 ${todo}개` : '모두 통과'}</span>
                      </span>
                      {measuring ? (
                        <span className="animate-pulse text-sm text-zinc-400">측정 중…</span>
                      ) : (
                        <MarkIcon mark={grade(max > 0 ? (score / max) * 100 : null)} />
                      )}
                    </summary>
                    <ul className="mb-3 space-y-2 border-l border-zinc-200 pl-4 text-sm dark:border-zinc-800">
                      {rows.map(({ item, state }) => (
                        <li key={item.code} className="flex items-start gap-2">
                          <span className="mt-0.5 shrink-0">
                            {item.area === 'perf' && perfPct === undefined ? (
                              <span className="text-xs text-zinc-400">측정 중</span>
                            ) : (
                              <MarkIcon mark={STATE_MARK[state]} size={16} />
                            )}
                          </span>
                          <span>
                            {item.title}
                            {(state === 'fail' || state === 'partial') && item.fix && (
                              <span className="block text-xs text-zinc-500">{item.fix}</span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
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
