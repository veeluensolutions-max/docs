// backend/src/services/pricingEngine.service.js
// Motor determinístico de formação de preço para Engenharia de Custos (Seção 4)

const round2 = (value) => {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const round4 = (value) => {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
};

/**
 * Valida se um valor numérico é finito e não negativo.
 */
function assertNonNegativeNumber(value, fieldName) {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    throw new Error(`Valor numérico inválido para "${fieldName}".`);
  }
  if (value < 0) {
    throw new Error(`O campo "${fieldName}" não pode ser negativo.`);
  }
}

/**
 * Soma itens de custo por categoria (CT, CL, CI).
 * Cada item: { description, category: 'CT' | 'CL' | 'CI', quantity, unit_value }
 */
function calculateCosts(items = []) {
  if (!Array.isArray(items)) {
    throw new Error('Lista de custos inválida.');
  }

  let ct = 0;
  let cl = 0;
  let ci = 0;
  const normalizedItems = [];

  for (const item of items) {
    const qty = Number(item.quantity);
    const unit = Number(item.unit_value);
    assertNonNegativeNumber(qty, item.description ? `quantidade (${item.description})` : 'quantidade');
    assertNonNegativeNumber(unit, item.description ? `valor unitário (${item.description})` : 'valor unitário');

    const subtotal = round2(qty * unit);
    const cat = (item.category || 'CT').toUpperCase();

    if (cat === 'CT') ct = round2(ct + subtotal);
    else if (cat === 'CL') cl = round2(cl + subtotal);
    else if (cat === 'CI') ci = round2(ci + subtotal);
    else ct = round2(ct + subtotal);

    normalizedItems.push({
      ...item,
      category: cat,
      quantity: qty,
      unit_value: unit,
      subtotal,
    });
  }

  const totalCost = round2(ct + cl + ci);
  return {
    CT: ct,
    CL: cl,
    CI: ci,
    C: totalCost,
    items: normalizedItems,
  };
}

/**
 * Avalia um preço de venda (PV) dado C, t (alíquota decimal) e v (despesas variáveis decimais).
 */
function evaluateSalePrice({ C, t, v = 0, pv }) {
  assertNonNegativeNumber(C, 'custo total (C)');
  assertNonNegativeNumber(t, 'tributos (t)');
  assertNonNegativeNumber(v, 'despesas variáveis (v)');

  if (typeof pv !== 'number' || Number.isNaN(pv) || !Number.isFinite(pv) || pv <= 0) {
    throw new Error('O preço de venda (PV) deve ser maior que zero.');
  }
  if (t + v >= 1) {
    throw new Error('A soma de tributos (t) e despesas variáveis (v) deve ser menor que 100% (t + v < 1).');
  }

  const taxes = round2(pv * t);
  const variableExpenses = round2(pv * v);
  const profit = round2(pv - C - taxes - variableExpenses);
  const margin = pv > 0 ? round4(profit / pv) : null;
  const profitability = C > 0 ? round4(profit / C) : null;

  return {
    pv: round2(pv),
    taxes,
    variableExpenses,
    profit,
    margin, // decimal (ex: 0.3014 = 30,14%)
    marginPercent: margin !== null ? round2(margin * 100) : null,
    profitability, // decimal (lucro / C)
    profitabilityPercent: profitability !== null ? round2(profitability * 100) : null,
  };
}

/**
 * Calcula todos os cenários obrigatórios da Seção 4:
 * - Ponto de equilíbrio: PE = C / (1 - t - v)
 * - Lucro sobre todos os custos: PV = C * (1 + L) / (1 - t - v)
 * - Lucro só sobre custos técnicos: PV = (C + CT * L) / (1 - t - v)
 * - Margem desejada sobre venda: PV = C / (1 - t - v - m)
 * - Preço fixo manual e aplicação de desconto (em reais ou percentual)
 */
function simulatePricing({
  CT,
  CL = 0,
  CI = 0,
  t,
  v = 0,
  L = 0,
  m = null,
  manualPrice = null,
  discountValue = 0,
  discountPercent = 0,
}) {
  assertNonNegativeNumber(CT, 'CT');
  assertNonNegativeNumber(CL, 'CL');
  assertNonNegativeNumber(CI, 'CI');
  assertNonNegativeNumber(t, 't');
  assertNonNegativeNumber(v, 'v');
  assertNonNegativeNumber(L, 'L');
  assertNonNegativeNumber(discountValue, 'desconto em reais');
  assertNonNegativeNumber(discountPercent, 'desconto percentual');

  const C = round2(CT + CL + CI);
  const denom = 1 - t - v;
  if (denom <= 0) {
    throw new Error('Denominador não positivo: t + v deve ser menor que 1 (100%).');
  }

  // 1. Ponto de equilíbrio (PE)
  const breakEvenPv = round2(C / denom);
  const breakEven = evaluateSalePrice({ C, t, v, pv: breakEvenPv });
  // Em PE exato, lucro monetário é 0,00 (ajusta diferença de 0,01 de arredondamento se existir)
  if (Math.abs(breakEven.profit) <= 0.01) {
    breakEven.profit = 0;
    breakEven.margin = 0;
    breakEven.marginPercent = 0;
  }

  // 2. Markup sobre todos os custos (C * (1 + L) / (1 - t - v))
  const markupTotalPv = round2((C * (1 + L)) / denom);
  const markupTotal = evaluateSalePrice({ C, t, v, pv: markupTotalPv });

  // 3. Markup somente sobre custos técnicos ((C + CT * L) / (1 - t - v))
  const markupTechnicalPv = round2((C + CT * L) / denom);
  const markupTechnical = evaluateSalePrice({ C, t, v, pv: markupTechnicalPv });

  // 4. Margem desejada sobre venda (C / (1 - t - v - m))
  let targetMargin = null;
  if (m !== null && m !== undefined) {
    assertNonNegativeNumber(m, 'margem desejada (m)');
    if (m >= 1) {
      throw new Error('Margem sobre venda (m) não pode ser igual ou superior a 100%. Para 150%, informe como lucro sobre custo (L).');
    }
    const marginDenom = 1 - t - v - m;
    if (marginDenom <= 0) {
      throw new Error('Denominador não positivo: t + v + m deve ser menor que 1 (100%).');
    }
    const targetMarginPv = round2(C / marginDenom);
    targetMargin = evaluateSalePrice({ C, t, v, pv: targetMarginPv });
  }

  // 5. Preço manual e desconto
  let manual = null;
  let discounted = null;
  if (manualPrice !== null && manualPrice !== undefined) {
    manual = evaluateSalePrice({ C, t, v, pv: Number(manualPrice) });

    if (discountPercent > 0 || discountValue > 0) {
      if (discountPercent >= 1) {
        throw new Error('Desconto percentual deve ser menor que 100%.');
      }
      let finalPv = manual.pv;
      if (discountPercent > 0) {
        finalPv = round2(finalPv * (1 - discountPercent));
      }
      if (discountValue > 0) {
        finalPv = round2(finalPv - discountValue);
      }
      if (finalPv <= 0) {
        throw new Error('O preço final após desconto deve ser maior que zero.');
      }
      discounted = evaluateSalePrice({ C, t, v, pv: finalPv });
    }
  }

  return {
    costs: { CT, CL, CI, C },
    params: { t, v, L, m },
    breakEven,
    markupTotal,
    markupTechnical,
    targetMargin,
    manual,
    discounted,
  };
}

module.exports = {
  round2,
  calculateCosts,
  evaluateSalePrice,
  simulatePricing,
};
