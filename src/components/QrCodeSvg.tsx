import { useMemo } from 'react';
import { generateQrMatrix } from '../utils/quickbiteLogic';

interface QrCodeSvgProps {
  payload: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({ payload, size = 148, label }: QrCodeSvgProps) {
  const matrix = useMemo(() => generateQrMatrix(payload), [payload]);
  const cells = matrix.length;

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div
        className="rounded-xl border border-[#F3E8DC] dark:border-[#332B26] bg-white p-3 shadow-xs"
        aria-label={label ?? `QR code for ${payload}`}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${cells} ${cells}`}
          role="img"
          aria-label={label ?? `Verification QR ${payload}`}
          className="block"
        >
          <rect width={cells} height={cells} fill="#FFFFFF" />
          {matrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#1C1917" /> : null
            )
          )}
        </svg>
      </div>
      {label ? (
        <span className="font-mono-num text-[11px] text-[#57534E] dark:text-[#A8A29E] tracking-tight">
          {label}
        </span>
      ) : null}
    </div>
  );
}
