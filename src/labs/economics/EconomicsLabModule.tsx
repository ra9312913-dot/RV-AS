import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LabModuleProps, SubjectLabMeta } from '../types';

export const ECONOMICS_LAB_META: SubjectLabMeta = {
  id: 'economics',
  shortLabel: 'Economics',
  fullLabel: 'Economics & Business Studies',
  stream: 'Class 11–12 · Microeconomics & Macroeconomics',
  practicals: [
    {
      id: 'micro',
      label: 'Supply, Demand & Elasticity',
      classLevel: 'Class 11 Micro',
      aim: 'Drag or shift Demand/Supply curves, measure Ed, Consumer/Producer Surplus, and Tax/Price controls.',
    },
    {
      id: 'macro',
      label: 'Keynesian AD-AS & Multiplier',
      classLevel: 'Class 12 Macro',
      aim: 'Explore Aggregate Demand shifts, Multiplier k = 1/(1−MPC), and inflationary/deflationary gaps.',
    },
  ],
};

export const EconomicsLabModule: React.FC<LabModuleProps> = ({
  activePracticalId,
  resetCounter,
  onUpdateInspector,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Micro state: Demand P = dInt - dSlope*Q, Supply P = sInt + sSlope*Q
  const [dInt, setDInt] = useState(100);
  const [dSlope, setDSlope] = useState(1.0);
  const [sInt, setSInt] = useState(15);
  const [sSlope, setSSlope] = useState(0.8);
  const [taxRate, setTaxRate] = useState(0);
  const [priceControlMode, setPriceControlMode] = useState<'none' | 'ceiling' | 'floor'>('none');
  const [priceControlVal, setPriceControlVal] = useState(45);
  const [draggingCurve, setDraggingCurve] = useState<'demand' | 'supply' | null>(null);

  // Macro Keynesian Cross state
  const [mpc, setMpc] = useState(0.75);
  const [autoC, setAutoC] = useState(120);
  const [invI, setInvI] = useState(180);
  const [govG, setGovG] = useState(150);
  const [potentialY, setPotentialY] = useState(1950);

  useEffect(() => {
    setDInt(100);
    setDSlope(1.0);
    setSInt(15);
    setSSlope(0.8);
    setTaxRate(0);
    setPriceControlMode('none');
    setPriceControlVal(45);
    setMpc(0.75);
    setAutoC(120);
    setInvI(180);
    setGovG(150);
    setPotentialY(1950);
  }, [resetCounter]);

  const micro = useMemo(() => {
    // Free-market equilibrium without tax
    const qEqFree = Math.max(0, (dInt - sInt) / (dSlope + sSlope));
    const pEqFree = dInt - dSlope * qEqFree;

    // With per-unit tax T shifted on Supply: P_buyer = sInt + T + sSlope*Q
    const qEqTax = Math.max(0, (dInt - (sInt + taxRate)) / (dSlope + sSlope));
    const pBuyer = dInt - dSlope * qEqTax;
    const pSeller = pBuyer - taxRate;

    // Active price control constraint
    let qTraded = qEqTax;
    let gapLabel = 'Market Clears';
    let gapQty = 0;
    if (priceControlMode === 'ceiling' && priceControlVal < pBuyer) {
      const qDem = Math.max(0, (dInt - priceControlVal) / dSlope);
      const qSup = Math.max(0, (priceControlVal - (sInt + taxRate)) / sSlope);
      qTraded = Math.min(qDem, qSup);
      gapQty = Math.max(0, qDem - qSup);
      gapLabel = `Shortage of ${gapQty.toFixed(1)} units`;
    } else if (priceControlMode === 'floor' && priceControlVal > pBuyer) {
      const qDem = Math.max(0, (dInt - priceControlVal) / dSlope);
      const qSup = Math.max(0, (priceControlVal - (sInt + taxRate)) / sSlope);
      qTraded = Math.min(qDem, qSup);
      gapQty = Math.max(0, qSup - qDem);
      gapLabel = `Surplus of ${gapQty.toFixed(1)} units`;
    }

    const cs = 0.5 * (dInt - pBuyer) * qEqTax;
    const ps = 0.5 * (pSeller - sInt) * qEqTax;
    const taxRevenue = taxRate * qEqTax;
    const dwl = 0.5 * taxRate * Math.max(0, qEqFree - qEqTax);
    const elasticityEd = qEqFree > 0 ? pEqFree / (dSlope * qEqFree) : 0;
    const buyerTaxShare = taxRate > 0 ? ((pBuyer - pEqFree) / taxRate) * 100 : 0;

    return {
      qEqFree,
      pEqFree,
      qEqTax,
      pBuyer,
      pSeller,
      qTraded,
      gapLabel,
      cs,
      ps,
      taxRevenue,
      dwl,
      elasticityEd,
      buyerTaxShare,
    };
  }, [dInt, dSlope, sInt, sSlope, taxRate, priceControlMode, priceControlVal]);

  const macro = useMemo(() => {
    const autonomousA = autoC + invI + govG;
    const multiplier = 1 / Math.max(0.05, 1 - mpc);
    const eqY = autonomousA * multiplier;
    const gap = eqY - potentialY;
    const gapType =
      Math.abs(gap) < 25
        ? 'Full Employment Equilibrium'
        : gap > 0
        ? `Inflationary Gap (+₹${gap.toFixed(0)} Cr)`
        : `Deflationary Gap (−₹${Math.abs(gap).toFixed(0)} Cr)`;
    return {
      autonomousA,
      multiplier,
      eqY,
      mps: 1 - mpc,
      gap,
      gapType,
    };
  }, [autoC, invI, govG, mpc, potentialY]);

  useEffect(() => {
    if (activePracticalId === 'micro') {
      onUpdateInspector({
        observations: {
          title: 'Microeconomic Equilibrium & Welfare Table',
          columns: ['Indicator', 'Value'],
          rows: [
            ['Equilibrium Price (P*)', `₹${micro.pBuyer.toFixed(2)}`],
            ['Equilibrium Quantity (Q*)', `${micro.qEqTax.toFixed(1)} units`],
            ['Point Elasticity |Ed| at Eq.', `${micro.elasticityEd.toFixed(2)} (${micro.elasticityEd > 1.05 ? 'Elastic' : micro.elasticityEd < 0.95 ? 'Inelastic' : 'Unitary'})`],
            ['Consumer Surplus (CS)', `₹${micro.cs.toFixed(1)}`],
            ['Producer Surplus (PS)', `₹${micro.ps.toFixed(1)}`],
            ['Govt. Tax Revenue', `₹${micro.taxRevenue.toFixed(1)}`],
            ['Deadweight Loss (DWL)', `₹${micro.dwl.toFixed(1)}`],
            ['Market Status', micro.gapLabel],
          ],
        },
        summaryNote:
          taxRate > 0
            ? `Excise tax ₹${taxRate}/unit splits ${micro.buyerTaxShare.toFixed(0)}% onto Buyers and ${(100 - micro.buyerTaxShare).toFixed(0)}% onto Sellers.`
            : 'Drag either curve directly on the canvas to simulate demand or supply shocks.',
        formulas: [
          {
            title: 'Price Elasticity of Demand',
            formula: '|Ed| = (ΔQ / ΔP) · (P / Q) = (1 / slope) · (P* / Q*)',
            explanation: 'Flatter demand yields higher elasticity, shifting greater tax burden onto producers.',
          },
          {
            title: 'Consumer & Producer Surplus',
            formula: 'CS = ½(Pₘₐₓ − P*)·Q* | PS = ½(P* − Pₘᵢₙ)·Q*',
            explanation: 'Total social welfare is maximized where marginal benefit equals marginal cost.',
          },
        ],
      });
    } else {
      onUpdateInspector({
        observations: {
          title: 'Keynesian National Income Equilibrium',
          columns: ['Macro Variable', 'Value'],
          rows: [
            ['Marginal Propensity to Consume (MPC)', mpc.toFixed(2)],
            ['Marginal Propensity to Save (MPS)', macro.mps.toFixed(2)],
            ['Investment Multiplier (k)', `${macro.multiplier.toFixed(2)}×`],
            ['Autonomous Expenditure (Ā)', `₹${macro.autonomousA} Cr`],
            ['Equilibrium Income (Y*)', `₹${macro.eqY.toFixed(0)} Cr`],
            ['Full-Employment GDP (Yf)', `₹${potentialY} Cr`],
            ['Macroeconomic State', macro.gapType],
          ],
        },
        formulas: [
          {
            title: 'Investment Multiplier',
            formula: 'k = ΔY / ΔI = 1 / (1 − MPC) = 1 / MPS',
            explanation: 'Higher MPC amplifies every rupee of autonomous investment or government spending into larger GDP growth.',
          },
          {
            title: 'Keynesian Equilibrium Condition',
            formula: 'Y = AD = Ā + MPC·Y ⇒ Y* = Ā / (1 − MPC)',
            explanation: 'Equilibrium occurs where Aggregate Demand crosses the 45° Aggregate Supply line.',
          },
        ],
      });
    }
  }, [activePracticalId, micro, macro, taxRate, mpc, potentialY, onUpdateInspector]);

  // Draw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 700;
    const h = canvas.clientHeight || 360;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    const padL = 54;
    const padB = 40;
    const padT = 24;
    const padR = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    if (activePracticalId === 'micro') {
      const maxQ = 100;
      const maxP = 125;
      const toPx = (q: number) => padL + (q / maxQ) * plotW;
      const toPy = (p: number) => h - padB - (p / maxP) * plotH;

      // Grid
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      for (let g = 20; g <= 100; g += 20) {
        ctx.beginPath();
        ctx.moveTo(toPx(g), padT);
        ctx.lineTo(toPx(g), h - padB);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(padL, toPy(g));
        ctx.lineTo(w - padR, toPy(g));
        ctx.stroke();
      }

      // Consumer Surplus & Producer Surplus Shading
      if (micro.qEqTax > 0) {
        ctx.fillStyle = 'rgba(2, 132, 199, 0.14)';
        ctx.beginPath();
        ctx.moveTo(toPx(0), toPy(dInt));
        ctx.lineTo(toPx(micro.qEqTax), toPy(micro.pBuyer));
        ctx.lineTo(toPx(0), toPy(micro.pBuyer));
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(5, 150, 105, 0.14)';
        ctx.beginPath();
        ctx.moveTo(toPx(0), toPy(sInt));
        ctx.lineTo(toPx(micro.qEqTax), toPy(micro.pSeller));
        ctx.lineTo(toPx(0), toPy(micro.pSeller));
        ctx.closePath();
        ctx.fill();

        if (taxRate > 0) {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.18)';
          ctx.fillRect(
            toPx(0),
            toPy(micro.pBuyer),
            toPx(micro.qEqTax) - toPx(0),
            toPy(micro.pSeller) - toPy(micro.pBuyer)
          );
          // Deadweight loss triangle
          ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
          ctx.beginPath();
          ctx.moveTo(toPx(micro.qEqTax), toPy(micro.pBuyer));
          ctx.lineTo(toPx(micro.qEqTax), toPy(micro.pSeller));
          ctx.lineTo(toPx(micro.qEqFree), toPy(micro.pEqFree));
          ctx.closePath();
          ctx.fill();
        }
      }

      // Axes
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, h - padB);
      ctx.lineTo(w - padR, h - padB);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '11px sans-serif';
      ctx.fillText('Price (₹)', 10, padT + 10);
      ctx.fillText('Quantity (Q)', w - 95, h - 12);

      // Demand Curve
      const qDZero = Math.min(maxQ, dInt / dSlope);
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(toPx(0), toPy(Math.min(maxP, dInt)));
      ctx.lineTo(toPx(qDZero), toPy(Math.max(0, dInt - dSlope * qDZero)));
      ctx.stroke();
      ctx.fillStyle = '#0284C7';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('D', toPx(qDZero) - 10, toPy(Math.max(0, dInt - dSlope * qDZero)) - 8);

      // Supply Curve (Original + Tax-shifted)
      const qSMax = Math.min(maxQ, (maxP - sInt) / sSlope);
      ctx.strokeStyle = taxRate > 0 ? '#94A3B8' : '#059669';
      ctx.lineWidth = taxRate > 0 ? 1.8 : 3;
      if (taxRate > 0) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(toPx(0), toPy(sInt));
      ctx.lineTo(toPx(qSMax), toPy(sInt + sSlope * qSMax));
      ctx.stroke();
      ctx.setLineDash([]);

      if (taxRate > 0) {
        const qSTaxMax = Math.min(maxQ, (maxP - (sInt + taxRate)) / sSlope);
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(toPx(0), toPy(sInt + taxRate));
        ctx.lineTo(toPx(qSTaxMax), toPy(sInt + taxRate + sSlope * qSTaxMax));
        ctx.stroke();
        ctx.fillStyle = '#059669';
        ctx.fillText('S + Tax', toPx(qSTaxMax) - 42, toPy(sInt + taxRate + sSlope * qSTaxMax) + 16);
      } else {
        ctx.fillStyle = '#059669';
        ctx.fillText('S', toPx(qSMax) - 14, toPy(sInt + sSlope * qSMax) + 16);
      }

      // Price Ceiling / Floor line
      if (priceControlMode !== 'none') {
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(padL, toPy(priceControlVal));
        ctx.lineTo(w - padR, toPy(priceControlVal));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#DC2626';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(
          `${priceControlMode === 'ceiling' ? 'Price Ceiling' : 'Price Floor'} ₹${priceControlVal}`,
          padL + 10,
          toPy(priceControlVal) - 6
        );
      }

      // Equilibrium dot
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(toPx(micro.qEqTax), toPy(micro.pBuyer), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`E*(Q=${micro.qEqTax.toFixed(1)}, P=₹${micro.pBuyer.toFixed(1)})`, toPx(micro.qEqTax) + 8, toPy(micro.pBuyer) - 8);
    } else {
      // Keynesian Cross AD-AS Diagram
      const maxY = 3000;
      const toPx = (y: number) => padL + (y / maxY) * plotW;
      const toPy = (ad: number) => h - padB - (ad / maxY) * plotH;

      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      for (let g = 500; g <= 2500; g += 500) {
        ctx.beginPath();
        ctx.moveTo(toPx(g), padT);
        ctx.lineTo(toPx(g), h - padB);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(padL, toPy(g));
        ctx.lineTo(w - padR, toPy(g));
        ctx.stroke();
      }

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, h - padB);
      ctx.lineTo(w - padR, h - padB);
      ctx.stroke();

      // Potential GDP Vertical Line Yf
      ctx.strokeStyle = '#059669';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(toPx(potentialY), padT);
      ctx.lineTo(toPx(potentialY), h - padB);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#059669';
      ctx.font = '11px sans-serif';
      ctx.fillText(`Yf=${potentialY}`, toPx(potentialY) + 4, padT + 14);

      // 45-degree AS Line (Y = AD)
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toPx(0), toPy(0));
      ctx.lineTo(toPx(maxY), toPy(maxY));
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillText('AS (45°)', toPx(2450), toPy(2620));

      // AD Curve: AD = autonomousA + mpc * Y
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(toPx(0), toPy(macro.autonomousA));
      ctx.lineTo(toPx(maxY), toPy(macro.autonomousA + mpc * maxY));
      ctx.stroke();
      ctx.fillStyle = '#0284C7';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('AD = Ā + MPC·Y', toPx(1900), toPy(macro.autonomousA + mpc * 1900) - 10);

      // Equilibrium Point
      const clampedY = Math.min(maxY, macro.eqY);
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(toPx(clampedY), toPy(clampedY), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`Y* = ₹${macro.eqY.toFixed(0)}`, toPx(clampedY) + 8, toPy(clampedY) + 14);
    }
  }, [activePracticalId, dInt, dSlope, sInt, sSlope, taxRate, priceControlMode, priceControlVal, micro, macro, mpc, potentialY]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePracticalId !== 'micro') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padL = 54;
    const padB = 40;
    const padT = 24;
    const padR = 28;
    const q = Math.max(0, Math.min(100, ((e.clientX - rect.left - padL) / (rect.width - padL - padR)) * 100));
    const p = Math.max(0, Math.min(125, ((rect.height - padB - (e.clientY - rect.top)) / (rect.height - padT - padB)) * 125));
    const distD = Math.abs(p - (dInt - dSlope * q));
    const distS = Math.abs(p - (sInt + taxRate + sSlope * q));
    if (distD <= distS && distD < 25) setDraggingCurve('demand');
    else if (distS < 25) setDraggingCurve('supply');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingCurve || activePracticalId !== 'micro') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const padL = 54;
    const padB = 40;
    const padT = 24;
    const padR = 28;
    const q = Math.max(0, Math.min(100, ((e.clientX - rect.left - padL) / (rect.width - padL - padR)) * 100));
    const p = Math.max(5, Math.min(120, ((rect.height - padB - (e.clientY - rect.top)) / (rect.height - padT - padB)) * 125));
    if (draggingCurve === 'demand') {
      setDInt(Math.max(40, Math.min(130, Math.round(p + dSlope * q))));
    } else {
      setSInt(Math.max(0, Math.min(70, Math.round(p - taxRate - sSlope * q))));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {activePracticalId === 'micro' ? (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Demand Shift (Intercept): {dInt}</span>
            <input type="range" min={50} max={125} value={dInt} onChange={(e) => setDInt(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Supply Shift (Intercept): {sInt}</span>
            <input type="range" min={0} max={60} value={sInt} onChange={(e) => setSInt(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Unit Tax (₹/unit): ₹{taxRate}</span>
            <input type="range" min={0} max={40} step={2} value={taxRate} onChange={(e) => setTaxRate(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Demand Slope: {dSlope.toFixed(2)}</span>
            <input type="range" min={0.4} max={2.0} step={0.1} value={dSlope} onChange={(e) => setDSlope(parseFloat(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Price Intervention</span>
            <select
              value={priceControlMode}
              onChange={(e) => setPriceControlMode(e.target.value as 'none' | 'ceiling' | 'floor')}
              className="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
            >
              <option value="none">Free Market Equilibrium</option>
              <option value="ceiling">Price Ceiling (Max Cap)</option>
              <option value="floor">Price Floor (MSP)</option>
            </select>
          </label>
          {priceControlMode !== 'none' && (
            <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
              <span>Controlled Price: ₹{priceControlVal}</span>
              <input type="range" min={15} max={105} value={priceControlVal} onChange={(e) => setPriceControlVal(parseInt(e.target.value, 10))} />
            </label>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>MPC: {mpc.toFixed(2)}</span>
            <input type="range" min={0.3} max={0.9} step={0.05} value={mpc} onChange={(e) => setMpc(parseFloat(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Investment I: ₹{invI} Cr</span>
            <input type="range" min={50} max={450} step={10} value={invI} onChange={(e) => setInvI(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Govt. Spend G: ₹{govG} Cr</span>
            <input type="range" min={50} max={450} step={10} value={govG} onChange={(e) => setGovG(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
            <span>Full Emp. Yf: ₹{potentialY}</span>
            <input type="range" min={1000} max={2800} step={50} value={potentialY} onChange={(e) => setPotentialY(parseInt(e.target.value, 10))} />
          </label>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-[#CBD5E1] bg-white">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingCurve(null)}
          onPointerLeave={() => setDraggingCurve(null)}
          className="block h-[360px] w-full touch-none"
        />
      </div>
    </div>
  );
};
