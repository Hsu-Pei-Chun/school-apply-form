import { toSVG } from 'bwip-js/node';

export function renderCode128Svg(text: string, height = 15): string {
  return toSVG({
    bcid: 'code128',
    text,
    scale: 3,
    height,
    includetext: false,
    paddingwidth: 10,
  });
}
