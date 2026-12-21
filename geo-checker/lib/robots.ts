// robots.txt 해석. 구글 해석 방식을 따른다
// 출처: https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt

interface Rule {
  allow: boolean;
  path: string;
}
interface Group {
  agents: string[];
  rules: Rule[];
}
export interface Robots {
  groups: Group[];
  sitemaps: string[];
}

// "Googlebot/1.2", "googlebot*" → "googlebot" (이름 뒤의 다른 글자는 무시, 대소문자 무시)
const agentToken = (v: string) => v.toLowerCase().match(/^[a-z0-9_-]+|^\*/)?.[0] ?? '';

export function parseRobots(text: string): Robots {
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | null = null;

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();

    if (key === 'user-agent') {
      // 규칙이 나온 뒤의 user-agent는 새 그룹, 연달아 나온 user-agent는 같은 그룹
      if (!current || current.rules.length > 0) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(agentToken(value));
    } else if ((key === 'allow' || key === 'disallow') && current) {
      if (value) current.rules.push({ allow: key === 'allow', path: value }); // 빈 Disallow = 제한 없음
    } else if (key === 'sitemap' && value) {
      sitemaps.push(value); // 그룹과 상관없음
    }
  }
  return { groups, sitemaps };
}

// "*"는 아무 글자 0개 이상, 끝의 "$"는 주소 끝. 경로 대소문자는 구분
function toRegex(path: string): RegExp {
  const end = path.endsWith('$');
  const body = (end ? path.slice(0, -1) : path)
    .split('*')
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${end ? '$' : ''}`);
}

// shortcut: %인코딩 정규화(/a%2Fb vs /a/b)는 하지 않는다. 오판 사례가 나오면 RFC 9309 2.2.2대로 정규화할 것
export function isAllowed(robots: Robots, agent: string, path: string): boolean {
  const token = agent.toLowerCase();
  // 이름이 맞는 그룹들을 합쳐서 쓰고, 없으면 "*" 그룹들 (둘을 섞지는 않음)
  let groups = robots.groups.filter((g) => g.agents.includes(token));
  if (groups.length === 0) groups = robots.groups.filter((g) => g.agents.includes('*'));

  let best: Rule | null = null;
  for (const rule of groups.flatMap((g) => g.rules)) {
    if (!toRegex(rule.path).test(path)) continue;
    // 더 긴 규칙이 이기고, 길이가 같으면 Allow(덜 제한적인 쪽)가 이긴다
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}
