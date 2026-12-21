'use strict';

// ─────────────────────────────────────────────
// [이 파일의 역할] 고객사 코드 폴더를 "읽기 규칙"(lib/readPolicy.js)으로 훑어서 결과 목록만 보여 줍니다.
//   - 어떤 파일이 "내용을 읽는 파일"이 되고, 어떤 파일이 "이름만 보는 파일"인지 눈으로 확인하는 점검용입니다.
//   - 파일 내용은 한 번도 열지 않고, 이름·경로·크기·이유만 출력합니다. 그래서 출력 결과를 다른 사람이나 AI 에게 붙여 넣어도 코드 내용은 새지 않습니다.
//     (파일 이름 자체는 보이므로, 이름에 개인정보가 있는 파일이 있다면 붙여 넣기 전에 확인하세요.)
//
// 사용법:  npm run scan -- 코드폴더경로 [--out 결과파일.txt]
// ─────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const { scanFolder } = require('../lib/readPolicy');

const REASON_LABEL = {
  'backend-file': '백엔드/설정 확장자(.php 등)',
  'not-front-file': '화면용이 아닌 파일(이미지 등)',
  'names-only-dir': '관리자·공통·설정 폴더 안',
  'secret-name': '비밀번호/설정이 들어갈 만한 이름',
  minified: '압축 파일(.min)',
  'too-large': '1MB 초과',
  symlink: '바로가기(링크)',
};

function kb(size) {
  return (size / 1024).toFixed(1) + 'KB';
}

// 파일 경로 목록을 최상위 폴더별로 묶는다. 폴더 없이 루트에 있는 파일은 '(루트)'
function groupByTop(items) {
  const groups = new Map();
  for (const item of items) {
    const slash = item.rel.indexOf('/');
    const top = slash === -1 ? '(루트)' : item.rel.slice(0, slash);
    if (!groups.has(top)) groups.set(top, []);
    groups.get(top).push(item);
  }
  return groups;
}

// 훑은 결과(scanFolder 반환값)를 사람이 읽는 글로 만든다
function formatReport(root, r) {
  const lines = [];
  lines.push('코드 폴더: ' + root);
  lines.push('');
  lines.push('■ 요약');
  lines.push('  내용을 읽는 파일: ' + r.readable.length + '개');
  lines.push('  이름만 보는 파일: ' + r.namesOnly.length + '개');
  const byReason = {};
  for (const item of r.namesOnly) byReason[item.reason] = (byReason[item.reason] || 0) + 1;
  for (const reason of Object.keys(byReason)) {
    lines.push('    - ' + (REASON_LABEL[reason] || reason) + ': ' + byReason[reason] + '개');
  }
  lines.push('  안쪽을 보지 않은 폴더: ' + r.skippedDirs.length + '개');
  lines.push('  관리자 폴더: ' + (r.adminDirs.length ? r.adminDirs.join(', ') : '없음'));
  if (r.truncated) lines.push('  ※ 파일이 너무 많아 일부만 훑었습니다.');

  lines.push('');
  lines.push('■ 내용을 읽는 파일 (폴더별) ← 여기에 비밀번호·설정이 들어갈 만한 파일이 있는지 확인하세요');
  const groups = groupByTop(r.readable);
  for (const top of Array.from(groups.keys()).sort()) {
    const items = groups.get(top);
    lines.push('  [' + top + '] ' + items.length + '개');
    for (const item of items) lines.push('    ' + item.rel + '  (' + kb(item.size) + ')');
  }

  lines.push('');
  lines.push('■ 이름만 보는 파일 (이유별)');
  for (const reason of Object.keys(byReason).sort()) {
    lines.push('  [' + (REASON_LABEL[reason] || reason) + ']');
    for (const item of r.namesOnly) {
      if (item.reason === reason) lines.push('    ' + item.rel);
    }
  }

  lines.push('');
  lines.push('■ 안쪽을 보지 않은 폴더');
  for (const dir of r.skippedDirs) lines.push('  ' + dir);
  return lines.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  const outIndex = args.indexOf('--out');
  let outFile = null;
  if (outIndex !== -1) {
    outFile = args[outIndex + 1];
    args.splice(outIndex, 2);
  }
  const target = args[0];
  if (!target) {
    console.error('사용법: npm run scan -- 코드폴더경로 [--out 결과파일.txt]');
    process.exit(1);
  }
  const root = path.resolve(target);
  let stat;
  try {
    stat = fs.statSync(root);
  } catch (err) {
    console.error('폴더를 찾을 수 없습니다: ' + root);
    process.exit(1);
  }
  if (!stat.isDirectory()) {
    console.error('폴더 경로를 입력해 주세요: ' + root);
    process.exit(1);
  }

  const report = formatReport(root, scanFolder(root));
  if (outFile) {
    fs.writeFileSync(outFile, report + '\n', 'utf8');
    console.log('결과를 저장했습니다: ' + path.resolve(outFile));
  } else {
    console.log(report);
  }
}

if (require.main === module) main(process.argv);

module.exports = { formatReport };
