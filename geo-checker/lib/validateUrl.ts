import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// 사용자 입력·외부 응답 문제를 나타내는 에러. route.ts가 status로 HTTP 응답 코드를 정한다
export class CheckError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

// 외부에서 접근하면 안 되는 주소 대역
const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],       // "이 네트워크"
  ['10.0.0.0', 8],      // 사설망
  ['100.64.0.0', 10],   // 통신사 공유 주소(CGNAT)
  ['127.0.0.0', 8],     // 루프백
  ['169.254.0.0', 16],  // 링크로컬 (클라우드 메타데이터 169.254.169.254 포함)
  ['172.16.0.0', 12],   // 사설망
  ['192.168.0.0', 16],  // 사설망
  ['224.0.0.0', 4],     // 멀티캐스트
  ['240.0.0.0', 4],     // 예약·브로드캐스트
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128],          // 미지정
  ['::1', 128],         // 루프백
  ['fc00::', 7],        // 사설망(ULA)
  ['fe80::', 10],       // 링크로컬
  ['ff00::', 8],        // 멀티캐스트
] as const) blocked.addSubnet(net, prefix, 'ipv6');

function isBlocked(ip: string): boolean {
  // IPv6 안에 IPv4를 담은 표기는 IPv4로 꺼내서 검사.
  // ::ffff:127.0.0.1 또는 URL 객체가 바꿔 주는 16진수 표기 ::ffff:7f00:1 두 가지
  const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (dotted) return blocked.check(dotted[1], 'ipv4');
  const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (hex) {
    const [a, b] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
    return blocked.check(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`, 'ipv4');
  }
  return blocked.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');
}

// shortcut: 검증 시점과 fetch 접속 시점의 DNS 조회가 달라지는 DNS 리바인딩은 막지 못한다.
// 공개 서비스로 운영할 때는 undici dispatcher의 connect.lookup에서 같은 검사를 하도록 바꿀 것
export async function validateUrl(input: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new CheckError('올바른 URL 형식이 아닙니다.', 400);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new CheckError('http 또는 https 주소만 검사할 수 있습니다.', 400);
  }
  if (url.username || url.password) {
    throw new CheckError('아이디·비밀번호가 포함된 URL은 검사할 수 없습니다.', 400);
  }

  // URL 객체는 IPv6 주소를 [::1]처럼 대괄호로 감싸서 준다
  const host = url.hostname.replace(/^\[|\]$/g, '');

  let ips: string[];
  if (isIP(host)) {
    ips = [host];
  } else {
    try {
      ips = (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new CheckError('도메인을 찾을 수 없습니다.', 400);
    }
  }

  if (ips.some(isBlocked)) {
    throw new CheckError('내부 네트워크 주소는 검사할 수 없습니다.', 400);
  }
  return url;
}
