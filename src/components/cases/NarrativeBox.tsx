/**
 * Incident narrative box: a normal textarea, with a see-through layer behind it that
 * makes labels like "When:" / "Where:" stand out (blue + thicker) and draws a line on
 * each empty line, so every section is separated. Long explanations get no lines.
 * The layer uses the same font, size and spacing, so the cursor always stays in place
 * (the thicker look is a text-shadow, which does not change letter width).
 */
import React, { memo, useRef } from 'react';

const LABEL = /^(\s*)([A-Za-z][A-Za-z ()/'-]{0,30}:)(.*)$/;
const SHARED = 'px-4 py-3 text-[14px] font-medium leading-[28px] whitespace-pre-wrap break-words [scrollbar-gutter:stable]';

function Layer({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i, all) => {
        if (line.trim() === '') {
          return (
            <div
              key={i}
              className="h-[28px]"
              style={{ backgroundImage: 'linear-gradient(transparent 13px, rgba(120,120,128,0.35) 13px, rgba(120,120,128,0.35) 14px, transparent 14px)' }}
            />
          );
        }
        const m = LABEL.exec(line);
        if (!m) return <div key={i}>{line}</div>;
        return (
          <div
            key={i}
            // a one-line field ("When: ...") gets a line under it, unless an empty line (already a line) follows
            style={m[3].trim() && (all[i + 1] === undefined || all[i + 1].trim() !== '') ? { boxShadow: 'inset 0 -1px 0 rgba(120,120,128,0.35)' } : undefined}
          >
            {m[1]}
            <span className="text-[#0062CC] dark:text-[#5AA9FF]" style={{ textShadow: '0.45px 0 0 currentColor, -0.45px 0 0 currentColor' }}>
              {m[2]}
            </span>
            {m[3]}
          </div>
        );
      })}
    </>
  );
}

export const NarrativeBox = memo(function NarrativeBox({
  value, onChange, placeholder, rows,
}: { value: string; onChange: (v: string) => void; placeholder: string; rows: number }) {
  const layer = useRef<HTMLDivElement>(null);
  return (
    <div className="relative rounded-xl border border-[#D1D1D6] dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] focus-within:border-[#007AFF] focus-within:ring-1 focus-within:ring-[#007AFF]/30">
      <div
        ref={layer}
        aria-hidden
        className={`absolute inset-0 overflow-hidden pointer-events-none text-[#1D1D1F] dark:text-white ${SHARED}`}
      >
        <Layer text={value} />
      </div>
      <textarea
        data-incident-notes
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => { if (layer.current) layer.current.scrollTop = e.currentTarget.scrollTop; }}
        placeholder={placeholder}
        spellCheck
        className={`relative block w-full min-h-[200px] resize-y bg-transparent text-transparent caret-[#1D1D1F] dark:caret-white placeholder:text-[#8E8E93] focus:outline-none selection:bg-[#007AFF]/25 ${SHARED}`}
      />
    </div>
  );
});
