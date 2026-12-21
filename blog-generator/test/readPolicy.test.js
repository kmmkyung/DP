'use strict';

// 읽기 정책(lib/readPolicy.js) 검사. 실행: npm test
// 임시 폴더(os.tmpdir)에 가짜 고객사 코드를 만들어서 시험하므로 프로젝트 폴더에는 아무것도 남지 않습니다.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { classify, scanFolder, readFrontFile } = require('../lib/readPolicy');

const SECRET = 'SECRET_DB_PASSWORD_9f3a';

// 가짜 고객사 코드 폴더. 비밀번호 글자(SECRET)가 들어 있는 파일이 여러 곳에 있다.
function makeTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'readpolicy-'));
  const files = {
    'index.html': '<h1>hi</h1>',
    'css/style.css': 'body { margin: 0; }',
    'js/app.js': 'console.log(1);',
    'js/jquery.min.js': 'x',
    'config.js': 'const key = "' + SECRET + '";',
    'about.php': '<?php $pw = "' + SECRET + '"; ?>',
    'adm/board_list.php': '<?php ?>',
    'adm/login.js': 'x',
    'include/common/common.php': '<?php $db_pw = "' + SECRET + '"; ?>',
    'uploads/홍길동_이력서.pdf': 'x',
    'data/dump.txt': SECRET,
    'node_modules/pkg/index.js': 'x',
    '.env': 'DB_PASSWORD=' + SECRET,
    '.git/config': 'x',
    'big.js': 'a'.repeat(1024 * 1024 + 1),
  };
  for (const rel of Object.keys(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, files[rel]);
  }
  return root;
}

// 파일 "내용"을 읽는 기능을 막아 두고 fn 을 실행한다. 한 번이라도 호출되면 calls 에 기록되고 오류가 난다.
function withReadsBlocked(fn) {
  const names = ['readFileSync', 'readFile', 'openSync', 'open', 'createReadStream', 'readSync'];
  const saved = {};
  const calls = [];
  for (const n of names) {
    saved[n] = fs[n];
    fs[n] = function () { calls.push(n); throw new Error('파일 내용을 읽으면 안 됩니다: ' + n); };
  }
  const savedPromise = fs.promises.readFile;
  fs.promises.readFile = function () { calls.push('promises.readFile'); throw new Error('파일 내용을 읽으면 안 됩니다'); };
  try {
    return { value: fn(), calls: calls };
  } finally {
    for (const n of names) fs[n] = saved[n];
    fs.promises.readFile = savedPromise;
  }
}

function rels(list) {
  return list.map(function (x) { return x.rel; }).sort();
}

test('classify: 화면용 파일만 읽고, 백엔드·설정·비밀 파일은 읽지 않는다', function () {
  const cases = [
    ['css/style.css', 100, true, 'front-file'],
    ['js/app.js', 100, true, 'front-file'],
    ['index.html', 100, true, 'front-file'],
    ['about.php', 100, false, 'backend-file'],
    ['page.PHP', 100, false, 'backend-file'],
    ['db.sql', 100, false, 'backend-file'],
    ['.htaccess', 100, false, 'not-front-file'],
    ['photo.png', 100, false, 'not-front-file'],
    ['config.js', 100, false, 'secret-name'],
    ['js/api_key.js', 100, false, 'secret-name'],
    ['js/jquery.min.js', 100, false, 'minified'],
    ['big.js', 2 * 1024 * 1024, false, 'too-large'],
    ['adm/login.js', 100, false, 'names-only-dir'],
    ['admin\\menu.html', 100, false, 'names-only-dir'],
    ['include/common/header.html', 100, false, 'names-only-dir'],
    ['uploads/a.js', 100, false, 'names-only-dir'],
    ['.git/hooks/x.js', 100, false, 'names-only-dir'],
  ];
  for (const [rel, size, read, reason] of cases) {
    const got = classify(rel, size);
    assert.equal(got.read, read, rel + ' → read');
    assert.equal(got.reason, reason, rel + ' → reason');
  }
});

test('scanFolder: 폴더를 훑는 동안 파일 내용을 한 번도 읽지 않는다', function (t) {
  const root = makeTree();
  t.after(function () { fs.rmSync(root, { recursive: true, force: true }); });

  const run = withReadsBlocked(function () { return scanFolder(root); });
  assert.deepEqual(run.calls, [], '내용을 읽는 기능이 호출되었습니다: ' + run.calls.join(', '));

  const r = run.value;
  assert.deepEqual(rels(r.readable), ['css/style.css', 'index.html', 'js/app.js']);
  assert.deepEqual(rels(r.namesOnly), [
    '.env', 'about.php', 'adm/board_list.php', 'adm/login.js', 'big.js', 'config.js', 'include/common/common.php', 'js/jquery.min.js',
  ]);
  assert.deepEqual(r.adminDirs, ['adm']);
  assert.deepEqual(r.skippedDirs.sort(), ['.git', 'data', 'node_modules', 'uploads']);
  const text = JSON.stringify(r);
  assert.ok(!text.includes(SECRET), '결과에 비밀번호 글자가 들어 있습니다');
  assert.ok(!text.includes('홍길동'), '업로드 폴더 안의 파일 이름이 목록에 올라 있습니다');
});

test('readFrontFile: 화면용 파일만 읽고, 나머지는 오류', function (t) {
  const root = makeTree();
  t.after(function () { fs.rmSync(root, { recursive: true, force: true }); });

  assert.equal(readFrontFile(root, 'css/style.css'), 'body { margin: 0; }');
  assert.equal(readFrontFile(root, 'index.html'), '<h1>hi</h1>');
  for (const rel of ['about.php', 'config.js', 'adm/login.js', 'include/common/common.php', '.env', 'js/jquery.min.js', 'big.js']) {
    assert.throws(function () { readFrontFile(root, rel); }, /읽기 정책상|읽을 수 없습니다/, rel);
  }
});

test('readFrontFile: 폴더 밖 경로와 링크(바로가기)를 이용한 우회를 막는다', function (t) {
  const root = makeTree();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'readpolicy-outside-'));
  t.after(function () {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(outside, 'secret.css'), '/* ' + SECRET + ' */');

  assert.throws(function () { readFrontFile(root, '../' + path.basename(outside) + '/secret.css'); }, /폴더 밖/);
  assert.throws(function () { readFrontFile(root, '..\\..\\etc\\passwd.css'); }, /폴더 밖|ENOENT|읽을 수 없습니다/);

  try {
    fs.symlinkSync(path.join(outside, 'secret.css'), path.join(root, 'link.css'));
    fs.symlinkSync(outside, path.join(root, 'linkdir'));
  } catch (err) {
    t.skip('이 환경에서는 링크를 만들 수 없어 링크 시험을 건너뜁니다: ' + err.code);
    return;
  }
  assert.throws(function () { readFrontFile(root, 'link.css'); }, /일반 파일이 아니라서/);
  assert.throws(function () { readFrontFile(root, 'linkdir/secret.css'); }, /폴더 밖/);
  const r = scanFolder(root);
  assert.ok(r.namesOnly.some(function (x) { return x.rel === 'link.css' && x.reason === 'symlink'; }), '링크 파일이 이름만 목록에 있어야 합니다');
  assert.ok(!JSON.stringify(r).includes(SECRET));
});

test('scan 점검 결과: 내용을 읽지 않고, 결과 글에 비밀번호·업로드 파일 이름이 없다', function (t) {
  const { formatReport } = require('../scripts/scan');
  const root = makeTree();
  t.after(function () { fs.rmSync(root, { recursive: true, force: true }); });

  const run = withReadsBlocked(function () { return formatReport(root, scanFolder(root)); });
  assert.deepEqual(run.calls, [], '내용을 읽는 기능이 호출되었습니다: ' + run.calls.join(', '));
  assert.ok(run.value.includes('css/style.css'));
  assert.ok(run.value.includes('about.php'));
  assert.ok(!run.value.includes(SECRET), '결과 글에 비밀번호 글자가 들어 있습니다');
  assert.ok(!run.value.includes('홍길동'), '결과 글에 업로드 폴더 안 파일 이름이 들어 있습니다');
});
