import { hexToRgb, RGB } from './colorUtils';

export const toLinear = (c: number): number => {
  const sRGB = c / 255;
  return sRGB <= 0.03928 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
};

export const CHANNEL_WEIGHTS = { r: 0.2126, g: 0.7152, b: 0.0722 } as const;
export type ChannelKey = 'r' | 'g' | 'b';

export interface ChannelLuminance {
  r: number;
  g: number;
  b: number;
}

export const relativeLuminanceComponents = ({ r, g, b }: RGB): ChannelLuminance => ({
  r: CHANNEL_WEIGHTS.r * toLinear(r),
  g: CHANNEL_WEIGHTS.g * toLinear(g),
  b: CHANNEL_WEIGHTS.b * toLinear(b),
});

export const relativeLuminance = ({ r, g, b }: RGB): number => {
  const comp = relativeLuminanceComponents({ r, g, b });
  return comp.r + comp.g + comp.b;
};

export const contrastRatio = (hex1: string, hex2: string): number => {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
};

export const formatRatio = (ratio: number): string => {
  return `${ratio.toFixed(2)}:1`;
};

export type WcagLevel = 'AAA' | 'AA' | 'Fail';

export interface WcagResult {
  ratio: number;
  normalAA: boolean;
  normalAAA: boolean;
  largeAA: boolean;
  largeAAA: boolean;
  uiComponentAA: boolean;
}

export const wcagPass = (hexForeground: string, hexBackground: string): WcagResult => {
  const ratio = contrastRatio(hexForeground, hexBackground);
  return {
    ratio,
    normalAA: ratio >= 4.5,
    normalAAA: ratio >= 7,
    largeAA: ratio >= 3,
    largeAAA: ratio >= 4.5,
    uiComponentAA: ratio >= 3,
  };
};

export const getOverallLevel = (r: WcagResult): WcagLevel => {
  if (r.normalAAA && r.largeAAA) return 'AAA';
  if (r.normalAA && r.largeAA) return 'AA';
  return 'Fail';
};

export const levelColor = (level: WcagLevel): string => {
  if (level === 'AAA') return '#059669';
  if (level === 'AA')  return '#10B981';
  return '#DC2626';
};

export const levelBadge = (level: WcagLevel): string => {
  if (level === 'AAA') return 'AAA';
  if (level === 'AA')  return 'AA';
  return 'FAIL';
};

export interface PaletteContrastReport {
  textOnBg: WcagResult;
  primaryOnBg: WcagResult;
  secondaryOnBg: WcagResult;
  textOnPrimary: WcagResult;
  textOnSecondary: WcagResult;
  primarySecondary: WcagResult;
  overallScore: number;
}

export const evaluatePalette = (
  primary: string,
  secondary: string,
  background: string,
  text: string,
): PaletteContrastReport => {
  const textOnBg = wcagPass(text, background);
  const primaryOnBg = wcagPass(primary, background);
  const secondaryOnBg = wcagPass(secondary, background);
  const textOnPrimary = wcagPass(text, primary);
  const textOnSecondary = wcagPass(text, secondary);
  const primarySecondary = wcagPass(primary, secondary);

  const weighted =
    textOnBg.ratio           * 0.28 +
    textOnPrimary.ratio      * 0.22 +
    textOnSecondary.ratio    * 0.18 +
    primaryOnBg.ratio        * 0.12 +
    secondaryOnBg.ratio      * 0.10 +
    primarySecondary.ratio   * 0.10;

  const maxRatio = 21;
  const score = Math.min(100, (weighted / 9) * 100);

  return {
    textOnBg, primaryOnBg, secondaryOnBg,
    textOnPrimary, textOnSecondary, primarySecondary,
    overallScore: Math.round(score * 10) / 10,
    _maxRatio: maxRatio as any,
  } as PaletteContrastReport;
};

export interface ChannelContribution {
  channel: ChannelKey;
  label: string;
  fgLinear: number;
  bgLinear: number;
  fgContrib: number;
  bgContrib: number;
  delta: number;
  deltaPct: number;
  weight: number;
}

export interface ChannelAnalysisResult {
  contributions: ChannelContribution[];
  weakestChannel: ChannelKey;
  weakestContribution: ChannelContribution;
  suggestion: string;
  isAcceptable: boolean;
}

const CHANNEL_LABELS: Record<ChannelKey, string> = {
  r: '红色通道',
  g: '绿色通道',
  b: '蓝色通道',
};

const CHANNEL_DISPLAY: Record<ChannelKey, string> = {
  r: 'R',
  g: 'G',
  b: 'B',
};

export const channelDisplay = (k: ChannelKey): string => CHANNEL_DISPLAY[k];

export const analyzeContrastChannels = (
  hexForeground: string,
  hexBackground: string,
): ChannelAnalysisResult => {
  const fgRgb = hexToRgb(hexForeground);
  const bgRgb = hexToRgb(hexBackground);
  const fgComp = relativeLuminanceComponents(fgRgb);
  const bgComp = relativeLuminanceComponents(bgRgb);

  const totalFgLum = fgComp.r + fgComp.g + fgComp.b;
  const totalBgLum = bgComp.r + bgComp.g + bgComp.b;
  const totalDelta = Math.abs(totalFgLum - totalBgLum) || 0.0001;
  const ratio = contrastRatio(hexForeground, hexBackground);
  const isAcceptable = ratio >= 7;

  const channels: ChannelKey[] = ['r', 'g', 'b'];
  const contributions: ChannelContribution[] = channels.map((ch) => {
    const fgLinear = toLinear(fgRgb[ch]);
    const bgLinear = toLinear(bgRgb[ch]);
    const fgContrib = fgComp[ch];
    const bgContrib = bgComp[ch];
    const delta = Math.abs(fgContrib - bgContrib);
    const deltaPct = (delta / totalDelta) * 100;
    return {
      channel: ch,
      label: CHANNEL_LABELS[ch],
      fgLinear,
      bgLinear,
      fgContrib,
      bgContrib,
      delta,
      deltaPct,
      weight: CHANNEL_WEIGHTS[ch],
    };
  });

  const sorted = [...contributions].sort((a, b) => a.deltaPct - b.deltaPct);
  const weakestContribution = sorted[0];
  const weakestChannel = weakestContribution.channel;

  const fgIsDarker = totalFgLum < totalBgLum;
  const suggestion = buildSuggestion(weakestChannel, weakestContribution, fgRgb, bgRgb, fgIsDarker, isAcceptable);

  return {
    contributions,
    weakestChannel,
    weakestContribution,
    suggestion,
    isAcceptable,
  };
};

const TOP_CHANNELS_HINT = '绿色通道（权重 0.7152）或红色通道（权重 0.2126）';

const buildSuggestion = (
  weakest: ChannelKey,
  contrib: ChannelContribution,
  fgRgb: RGB,
  bgRgb: RGB,
  fgIsDarker: boolean,
  isAcceptable: boolean,
): string => {
  const label = CHANNEL_LABELS[weakest];
  const fgVal = fgRgb[weakest];
  const bgVal = bgRgb[weakest];
  const gap = Math.abs(fgVal - bgVal);

  if (isAcceptable) {
    if (contrib.deltaPct < 15) {
      return `当前对比度已达 AAA（7:1），整体表现优秀。${label}贡献占比仅 ${contrib.deltaPct.toFixed(1)}%，主要由 ${TOP_CHANNELS_HINT} 支撑。若需微调，可继续放大 ${TOP_CHANNELS_HINT} 的亮度差以巩固优势。`;
    }
    return `当前对比度已达 AAA（7:1），整体表现优秀。${label}贡献相对较少（${contrib.deltaPct.toFixed(1)}%），属于均衡分布下的正常短板，无需刻意调整。`;
  }

  if (fgIsDarker) {
    if (gap < 60) {
      return `${label}亮度差不足（前景 ${fgVal} vs 背景 ${bgVal}）。建议：提高前景色 ${label} 分量（+20~40）或降低背景色 ${label} 分量（-20~40），拉大两色在该通道上的分离度。`;
    }
    if (contrib.deltaPct < 15) {
      return `${label}贡献占比仅 ${contrib.deltaPct.toFixed(1)}%，对对比度几乎无帮助。建议：优先调整 ${TOP_CHANNELS_HINT} 来快速提升整体亮度差，效果最显著。`;
    }
    return `${label}是当前对比度的短板（贡献 ${contrib.deltaPct.toFixed(1)}%）。可尝试将前景色 ${label} 值 ${fgVal} 再提高，或背景色 ${label} 值 ${bgVal} 再降低，以获取更大的亮度跨度。`;
  } else {
    if (gap < 60) {
      return `${label}亮度差不足（前景 ${fgVal} vs 背景 ${bgVal}）。建议：降低前景色 ${label} 分量（-20~40）或提高背景色 ${label} 分量（+20~40），拉大两色在该通道上的分离度。`;
    }
    if (contrib.deltaPct < 15) {
      return `${label}贡献占比仅 ${contrib.deltaPct.toFixed(1)}%，对对比度几乎无帮助。建议：优先调整 ${TOP_CHANNELS_HINT} 来快速提升整体亮度差，效果最显著。`;
    }
    return `${label}是当前对比度的短板（贡献 ${contrib.deltaPct.toFixed(1)}%）。可尝试将前景色 ${label} 值 ${fgVal} 再降低，或背景色 ${label} 值 ${bgVal} 再提高，以获取更大的亮度跨度。`;
  }
};
