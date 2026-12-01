'use strict';

// ─────────────────────────────────────────────
// [이 파일의 역할] 고객사 코드 폴더(projects/프로젝트명/code)를 분석할 때 "무엇을 읽어도 되는지" 정하는 보안 규칙입니다.
//
// [핵심 원칙] 백엔드 파일(.php 등)과 설정·비밀번호가 들어갈 만한 파일은 "이름만" 보고, "내용은 절대 읽지 않는다".
//   - 내용을 읽을 수 있는 파일: 화면용(프론트) 파일(.css .scss .sass .less .js .mjs .html .htm) 중 아래 제외 조건에 걸리지 않는 것
//   - 그 밖의 모든 파일: 이름과 경로만 목록에 올림 (내용은 열지 않음)
//
// [읽는 통로는 하나] 코드 분석 기능은 파일을 읽을 때 반드시 readFrontFile() 을 거쳐야 합니다.
//   여기서 같은 규칙을 한 번 더 검사하므로, 다른 곳에서 실수로 백엔드 파일을 읽는 일을 막습니다.
//   scanFolder() 는 폴더 목록(이름, 크기)만 조회하고 파일 내용은 열지 않습니다.
// ─────────────────────────────────────────────

const fs = require('fs');
const path = require('path');

// 내용을 읽어도 되는 화면용(프론트) 파일의 확장자
const FRONT_EXT = new Set(['.css', '.scss', '.sass', '.less', '.js', '.mjs', '.html', '.htm']);

// 이름만 보는 백엔드·설정 파일의 확장자 (이유 표시에만 쓰이며, FRONT_EXT 에 없으면 어차피 읽지 않음)
const BACKEND_EXT = new Set([
  '.php', '.phtml', '.inc', '.asp', '.aspx', '.jsp', '.py', '.rb', '.java', '.cs', '.go', '.pl', '.cgi',
  '.sh', '.bat', '.sql', '.env', '.ini', '.conf', '.cfg', '.yml', '.yaml', '.json', '.xml', '.htaccess', '.htpasswd',
  '.pem', '.key', '.crt', '.db', '.sqlite', '.bak', '.log',
]);

// 관리자 폴더로 보는 이름 (안쪽 파일 이름만 목록에 올림)
const ADMIN_DIRS = new Set(['admin', 'adm', 'administrator', 'manager', 'master', 'cms', 'backoffice']);

// 폴더 안의 파일을 "이름만" 보는 폴더: 관리자, 공통(include) 코드, 설정, API, 외부 플러그인 등
const NAMES_ONLY_DIRS = new Set([
  ...ADMIN_DIRS,
  'include', 'includes', 'inc', 'lib', 'libs', 'class', 'classes', 'core', 'config', 'configs', 'conf',
  'api', 'server', 'backend', 'model', 'models', 'controller', 'controllers', 'module', 'modules', 'plugin', 'plugins',
]);

// 안쪽 이름도 목록에 올리지 않는 폴더: 업로드된 파일(개인정보 가능), 백업, 로그, 외부 라이브러리 등
const NO_LIST_DIRS = new Set([
  'upload', 'uploads', 'files', 'data', 'backup', 'backups', 'bak', 'log', 'logs', 'tmp', 'temp', 'cache',
  'vendor', 'node_modules', 'sql', 'db', 'database',
]);

// 비밀번호·키가 들어 있을 수 있는 파일 이름 (확장자가 .js 여도 읽지 않음)
const SECRET_NAME = /secret|passw|credential|token|api[-_]?key|private|config|\.env|dbinfo/i;
const MINIFIED = /\.min\.(js|css)$/i;
const MAX_READ_BYTES = 1024 * 1024;       // 1MB 넘는 파일은 읽지 않음

function isHiddenDir(name) {
  return name.startsWith('.');
}

// 파일 하나를 "읽어도 되는지" 판정한다. rel = 코드 폴더 기준 경로, size = 파일 크기(바이트)
function classify(rel, size) {
  const parts = String(rel).split(/[\\/]+/).filter(Boolean);
  const name = parts[parts.length - 1] || '';
  const dirs = parts.slice(0, -1).map(function (d) { return d.toLowerCase(); });
  const ext = path.extname(name).toLowerCase();
  if (dirs.some(function (d) { return NAMES_ONLY_DIRS.has(d) || NO_LIST_DIRS.has(d) || isHiddenDir(d); })) {
    return { read: false, reason: 'names-only-dir' };
  }
  if (!FRONT_EXT.has(ext)) return { read: false, reason: BACKEND_EXT.has(ext) ? 'backend-file' : 'not-front-file' };
  if (SECRET_NAME.test(name)) return { read: false, reason: 'secret-name' };
  if (MINIFIED.test(name)) return { read: false, reason: 'minified' };
  if (size > MAX_READ_BYTES) return { read: false, reason: 'too-large' };
  return { read: true, reason: 'front-file' };
}

// 코드 폴더를 훑어 "읽을 수 있는 파일"과 "이름만 보는 파일"로 나눈다. 폴더 목록과 파일 크기만 조회하고 내용은 열지 않는다.
function scanFolder(root, options) {
  const maxEntries = (options && options.maxEntries) || 20000;
  const maxDepth = (options && options.maxDepth) || 12;
  const result = { readable: [], namesOnly: [], skippedDirs: [], adminDirs: [], truncated: false };
  let count = 0;

  function walk(dirAbs, rel, depth) {
    let entries;
    try {
      entries = fs.readdirSync(dirAbs, { withFileTypes: true });
    } catch (err) {
      return;
    }
    entries.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    for (const entry of entries) {
      if (count >= maxEntries) { result.truncated = true; return; }
      count++;
      const childRel = rel ? rel + '/' + entry.name : entry.name;
      const abs = path.join(dirAbs, entry.name);
      if (entry.isSymbolicLink()) {               // 링크는 따라가지 않음 (폴더 밖의 파일을 읽는 우회 방지)
        result.namesOnly.push({ rel: childRel, reason: 'symlink' });
        continue;
      }
      if (entry.isDirectory()) {
        const lower = entry.name.toLowerCase();
        if (ADMIN_DIRS.has(lower)) result.adminDirs.push(childRel);
        if (NO_LIST_DIRS.has(lower) || isHiddenDir(lower)) { result.skippedDirs.push(childRel); continue; }
        if (depth < maxDepth) walk(abs, childRel, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      let size = 0;
      try { size = fs.lstatSync(abs).size; } catch (err) { size = 0; }
      const verdict = classify(childRel, size);
      if (verdict.read) result.readable.push({ rel: childRel, size: size });
      else result.namesOnly.push({ rel: childRel, reason: verdict.reason });
    }
  }

  walk(path.resolve(root), '', 0);
  return result;
}

// 파일 내용을 읽는 "유일한 통로". 규칙에 맞지 않으면 읽지 않고 오류를 낸다.
function readFrontFile(root, rel) {
  const rootAbs = path.resolve(root);
  const abs = path.resolve(rootAbs, rel);
  if (abs !== rootAbs && !abs.startsWith(rootAbs + path.sep)) throw new Error('코드 폴더 밖의 파일은 읽을 수 없습니다.');
  const stat = fs.lstatSync(abs);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('일반 파일이 아니라서 읽을 수 없습니다: ' + rel);
  const realRoot = fs.realpathSync(rootAbs);
  const real = fs.realpathSync(abs);
  if (real !== realRoot && !real.startsWith(realRoot + path.sep)) throw new Error('코드 폴더 밖의 파일은 읽을 수 없습니다.');
  const relNorm = path.relative(rootAbs, abs).split(path.sep).join('/');
  const verdict = classify(relNorm, stat.size);
  if (!verdict.read) throw new Error('읽기 정책상 내용을 읽을 수 없는 파일입니다 (' + verdict.reason + '): ' + relNorm);
  return fs.readFileSync(abs, 'utf8');
}

module.exports = { classify, scanFolder, readFrontFile, FRONT_EXT, MAX_READ_BYTES };
