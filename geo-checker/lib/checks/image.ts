import type { CheerioAPI } from 'cheerio';
import type { CheckResult } from '@/types/result';

// 4단계 결정: alt 속성이 있는 이미지 비율. alt=""(장식 이미지)도 있는 것으로 인정. 이미지 없음 → na
export function checkImgAlt($: CheerioAPI): CheckResult {
  const imgs = $('img');
  if (imgs.length === 0) {
    return { code: 'img_alt', ratio: null, detected: '', message: '이미지가 없어 검사하지 않습니다.', fix: '' };
  }
  const withAlt = imgs.filter((_, el) => $(el).attr('alt') !== undefined).length;
  const missing = imgs.length - withAlt;
  return {
    code: 'img_alt',
    ratio: withAlt / imgs.length,
    detected: `${imgs.length}개 중 ${withAlt}개`,
    message: missing === 0 ? '모든 이미지에 alt가 있습니다.' : `alt가 없는 이미지가 ${missing}개입니다.`,
    fix: missing === 0 ? '' : '내용이 있는 이미지에는 설명을, 장식 이미지에는 alt=""를 넣으세요.',
  };
}
