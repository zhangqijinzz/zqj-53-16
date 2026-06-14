import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Award, FileText, Sparkles, Scale, ChevronDown, ChevronRight, AlertTriangle, TrendingUp } from 'lucide-react';
import { usePaletteStore } from '@/store/usePaletteStore';
import {
  evaluatePalette,
  getOverallLevel,
  levelColor,
  levelBadge,
  formatRatio,
  WcagResult,
  analyzeContrastChannels,
  ChannelAnalysisResult,
  ChannelKey,
  channelDisplay,
} from '@/utils/contrastCalc';

const Badge: React.FC<{ pass: boolean; label: string }> = ({ pass, label }) => (
  <span
    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
      pass
        ? 'bg-brand-50 text-brand-700 border-brand-200'
        : 'bg-red-50 text-red-700 border-red-200'
    }`}
  >
    {pass ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
    {label}
  </span>
);

const CHANNEL_BAR_COLORS: Record<ChannelKey, string> = {
  r: '#EF4444',
  g: '#10B981',
  b: '#3B82F6',
};

const ChannelBar: React.FC<{
  channel: ChannelKey;
  pct: number;
  isWeakest: boolean;
  weight: number;
  showWeakestBadge: boolean;
}> = ({ channel, pct, isWeakest, weight, showWeakestBadge }) => (
  <div className={`flex items-center gap-2 py-1 px-2 rounded ${showWeakestBadge && isWeakest ? 'bg-amber-50 ring-1 ring-amber-200' : ''}`}>
    <span
      className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${showWeakestBadge && isWeakest ? 'ring-2 ring-amber-400' : ''}`}
      style={{ backgroundColor: CHANNEL_BAR_COLORS[channel] }}
    >
      {channelDisplay(channel)}
    </span>
    <div className="flex-1 min-w-0">
      <div className="h-2 bg-canvas-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.min(100, pct)}%`,
            backgroundColor: CHANNEL_BAR_COLORS[channel],
          }}
        />
      </div>
    </div>
    <div className="text-right shrink-0 w-16">
      <div className="text-[10px] font-mono font-semibold text-stone-700">
        {pct.toFixed(1)}%
      </div>
      <div className="text-[9px] text-stone-400">
        权重 {weight}
      </div>
    </div>
    {showWeakestBadge && isWeakest && (
      <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700">
        <AlertTriangle size={8} />
        短板
      </span>
    )}
  </div>
);

const ChannelAnalysisPanel: React.FC<{
  fg: string;
  bg: string;
  analysis: ChannelAnalysisResult;
}> = ({ analysis }) => (
  <div className="mt-2 ml-36 mr-2 mb-2 p-3 bg-canvas-50 rounded-lg border border-canvas-100">
    <div className="flex items-center gap-2 mb-2">
      <TrendingUp size={12} className="text-stone-500" />
      <span className="text-[11px] font-semibold text-stone-700">通道分析 · 亮度差贡献占比</span>
      {analysis.isAcceptable && (
        <span className="ml-auto inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
          已达 AAA
        </span>
      )}
    </div>

    <div className="space-y-1 mb-3">
      {analysis.contributions.map((c) => (
        <ChannelBar
          key={c.channel}
          channel={c.channel}
          pct={c.deltaPct}
          isWeakest={c.channel === analysis.weakestChannel}
          weight={c.weight}
          showWeakestBadge={!analysis.isAcceptable}
        />
      ))}
    </div>

    <div className={`p-2 rounded border ${
      analysis.isAcceptable
        ? 'bg-emerald-50/50 border-emerald-100'
        : 'bg-white border-canvas-100'
    }`}>
      <div className="flex items-start gap-1.5">
        {analysis.isAcceptable ? (
          <CheckCircle2 size={12} className="text-emerald-500 mt-0.5 shrink-0" />
        ) : (
          <AlertTriangle size={12} className="text-amber-500 mt-0.5 shrink-0" />
        )}
        <div className="text-[11px] text-stone-600 leading-relaxed">
          {analysis.suggestion}
        </div>
      </div>
    </div>
  </div>
);

interface ContrastRowProps {
  label: string;
  fg: string;
  bg: string;
  r: WcagResult;
  icon?: React.ReactNode;
}

const ContrastRow: React.FC<ContrastRowProps> = ({ label, fg, bg, r, icon }) => {
  const [expanded, setExpanded] = useState(false);
  const level = getOverallLevel(r);
  const analysis = useMemo(() => analyzeContrastChannels(fg, bg), [fg, bg]);

  return (
    <div className="border-b last:border-0 border-canvas-100">
      <div
        className="flex items-center gap-3 py-2 cursor-pointer hover:bg-canvas-50 transition-colors rounded"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex w-28 shrink-0 items-center gap-1.5">
          <span className="text-stone-400 w-4 flex justify-center">
            {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </span>
          {icon && <span className="text-stone-500">{icon}</span>}
          <span className="text-[11px] font-medium text-stone-700">{label}</span>
        </div>
        <div className="flex gap-0.5 shrink-0">
          <div
            className="w-6 h-6 rounded-md border border-canvas-200 shadow-sm flex items-center justify-center text-[8px] font-mono"
            style={{ backgroundColor: bg, color: fg }}
            title={`bg:${bg}`}
          >
            Aa
          </div>
          <div
            className="w-6 h-6 rounded-md border border-canvas-200 -ml-1 shadow-sm"
            style={{ backgroundColor: fg }}
            title={`fg:${fg}`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-sm font-mono font-bold tracking-tight"
              style={{ color: levelColor(level) }}
            >
              {formatRatio(r.ratio)}
            </span>
            <Badge pass={r.normalAA} label="AA" />
            <Badge pass={r.normalAAA} label="AAA" />
          </div>
          <div className="mt-1 h-1.5 bg-canvas-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (r.ratio / 10) * 100)}%`,
                backgroundColor: levelColor(level),
              }}
            />
          </div>
        </div>
        <span
          className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border"
          style={{
            color: levelColor(level),
            borderColor: levelColor(level) + '40',
            backgroundColor: levelColor(level) + '10',
          }}
        >
          {levelBadge(level)}
        </span>
      </div>
      {expanded && <ChannelAnalysisPanel fg={fg} bg={bg} analysis={analysis} />}
    </div>
  );
};

const CircularScore: React.FC<{ score: number; label: string }> = ({ score, label }) => {
  const r = 42;
  const C = 2 * Math.PI * r;
  const offset = C - (score / 100) * C;
  const color = score >= 85 ? '#059669' : score >= 70 ? '#10B981' : score >= 50 ? '#F59E0B' : '#DC2626';
  const rating = score >= 90 ? '优秀' : score >= 75 ? '良好' : score >= 55 ? '一般' : '需优化';
  return (
    <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
      <svg width="128" height="128" viewBox="0 0 128 128" className="-rotate-90">
        <circle cx="64" cy="64" r={r} stroke="#F5F5F4" strokeWidth="8" fill="none" />
        <circle
          cx="64" cy="64" r={r}
          stroke={color} strokeWidth="8" fill="none"
          strokeDasharray={C} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-display font-bold text-3xl" style={{ color }}>
          {score.toFixed(0)}
        </div>
        <div className="text-[10px] font-semibold text-stone-500 mt-0.5 uppercase tracking-wider">
          {rating} · {label}
        </div>
      </div>
    </div>
  );
};

const ContrastScore: React.FC = () => {
  const { colors } = usePaletteStore();
  const report = useMemo(
    () => evaluatePalette(colors.primary, colors.secondary, colors.background, colors.text),
    [colors],
  );

  return (
    <div>
      <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
        <CircularScore score={report.overallScore} label="综合分" />
        <div className="flex-1 w-full">
          <div className="mb-2 text-[10px] text-stone-400 flex items-center gap-1">
            <ChevronRight size={10} />
            点击任意行展开 RGB 通道分析
          </div>
          <ContrastRow label="文字 vs 背景" icon={<FileText size={12} />}
            fg={colors.text} bg={colors.background} r={report.textOnBg} />
          <ContrastRow label="文字 vs 主色" icon={<Sparkles size={12} />}
            fg={colors.text} bg={colors.primary} r={report.textOnPrimary} />
          <ContrastRow label="文字 vs 辅色" icon={<Award size={12} />}
            fg={colors.text} bg={colors.secondary} r={report.textOnSecondary} />
          <ContrastRow label="主色 vs 背景" icon={<Scale size={12} />}
            fg={colors.primary} bg={colors.background} r={report.primaryOnBg} />
          <ContrastRow label="辅色 vs 背景" icon={<Scale size={12} />}
            fg={colors.secondary} bg={colors.background} r={report.secondaryOnBg} />
          <ContrastRow label="主色 vs 辅色" icon={<Scale size={12} />}
            fg={colors.primary} bg={colors.secondary} r={report.primarySecondary} />
        </div>
      </div>
    </div>
  );
};

export default ContrastScore;
