// backend/tests/pricingEngine.test.js
// Suite de testes automatizados T01 a T08 — Caso-Piloto: Bob's, Aeroporto de Fortaleza (Seções 10, 11 e 12)

const assert = require('assert');
const { calculateCosts, simulatePricing } = require('../src/services/pricingEngine.service');

const BOBS_FORTALEZA_ITEMS = [
  { description: 'Técnico', category: 'CT', unit: 'dia', quantity: 4, unit_value: 100.0 },
  { description: 'Engenharia', category: 'CT', unit: 'hora', quantity: 2, unit_value: 100.0 },
  { description: 'Equipamentos', category: 'CT', unit: 'campanha', quantity: 1, unit_value: 1000.0 },
  { description: 'Relatórios', category: 'CT', unit: 'conjunto', quantity: 1, unit_value: 200.0 },
  { description: 'Transporte interestadual', category: 'CL', unit: 'ida/volta', quantity: 1, unit_value: 700.0 },
  { description: 'Hospedagem', category: 'CL', unit: 'noite', quantity: 2, unit_value: 300.0 },
  { description: 'Alimentação', category: 'CL', unit: 'dia', quantity: 4, unit_value: 100.0 },
  { description: 'Transporte local', category: 'CL', unit: 'verba', quantity: 1, unit_value: 150.0 },
  { description: 'Equipamentos/bagagem', category: 'CL', unit: 'verba', quantity: 1, unit_value: 100.0 },
];

function runTests() {
  console.log('=== Executando Testes de Aceitação (T01 a T08) — Caso-Piloto Bob’s Fortaleza ===\n');

  // T01 – custos
  const costs = calculateCosts(BOBS_FORTALEZA_ITEMS);
  assert.strictEqual(costs.CT, 1800.0, 'CT deve ser R$ 1.800,00');
  assert.strictEqual(costs.CL, 1950.0, 'CL deve ser R$ 1.950,00');
  assert.strictEqual(costs.C, 3750.0, 'Custo total deve ser R$ 3.750,00');
  console.log('✔ T01 – Custos: CT R$ 1.800,00 + CL R$ 1.950,00 = R$ 3.750,00');

  // Simulação principal do piloto (t = 0.28, v = 0, L = 1.50, m = 0.30, manualPrice = 11480.60, discountValue = 1500)
  const sim = simulatePricing({
    CT: costs.CT,
    CL: costs.CL,
    CI: costs.CI,
    t: 0.28,
    v: 0,
    L: 1.5,
    m: 0.3,
    manualPrice: 11480.6,
    discountValue: 1500.0,
  });

  // T02 – equilíbrio
  assert.strictEqual(sim.breakEven.pv, 5208.33, 'PE deve ser R$ 5.208,33');
  assert.strictEqual(sim.breakEven.profit, 0.0, 'Lucro no PE deve ser R$ 0,00');
  console.log('✔ T02 – Equilíbrio: PE R$ 5.208,33 | Lucro R$ 0,00');

  // T03 – markup 150% geral
  assert.strictEqual(sim.markupTotal.pv, 13020.83, 'PV markup 150% geral deve ser R$ 13.020,83');
  assert.strictEqual(sim.markupTotal.profit, 5625.0, 'Lucro markup 150% geral deve ser R$ 5.625,00');
  assert.strictEqual(sim.markupTotal.marginPercent, 43.2, 'Margem markup 150% geral deve ser 43,20%');
  console.log('✔ T03 – Markup 150% geral: PV R$ 13.020,83 | Lucro R$ 5.625,00 | Margem 43,20%');

  // T04 – markup técnico
  assert.strictEqual(sim.markupTechnical.pv, 8958.33, 'PV markup 150% técnico deve ser R$ 8.958,33');
  assert.strictEqual(sim.markupTechnical.profit, 2700.0, 'Lucro markup 150% técnico deve ser R$ 2.700,00');
  console.log('✔ T04 – Markup técnico: PV R$ 8.958,33 | Lucro R$ 2.700,00');

  // T05 – preço fixo
  assert.strictEqual(sim.manual.pv, 11480.6, 'Preço fixo deve ser R$ 11.480,60');
  assert.strictEqual(sim.manual.taxes, 3214.57, 'Tributos sobre R$ 11.480,60 devem ser R$ 3.214,57');
  assert.strictEqual(sim.manual.profit, 4516.03, 'Lucro sobre R$ 11.480,60 deve ser R$ 4.516,03');
  console.log('✔ T05 – Preço fixo: R$ 11.480,60 → Tributos R$ 3.214,57 | Lucro R$ 4.516,03');

  // T06 – desconto
  assert.strictEqual(sim.discounted.pv, 9980.6, 'Preço com desconto de R$ 1.500,00 deve ser R$ 9.980,60');
  assert.strictEqual(sim.discounted.profit, 3436.03, 'Lucro após desconto deve ser R$ 3.436,03');
  console.log('✔ T06 – Desconto: R$ 1.500,00 sobre R$ 11.480,60 → R$ 9.980,60 | Lucro R$ 3.436,03');

  // T07 – margem de 30%
  assert.strictEqual(sim.targetMargin.pv, 8928.57, 'PV para margem de 30% deve ser R$ 8.928,57');
  assert.strictEqual(sim.targetMargin.marginPercent, 30.0, 'Margem deve ser 30,00%');
  console.log('✔ T07 – Margem de 30%: PV R$ 8.928,57 | Margem 30,00%');

  // T08 – inválidos
  assert.throws(
    () => simulatePricing({ CT: 1800, CL: 1950, t: 0.28, m: 1.5 }),
    /Margem sobre venda/,
    'Deve rejeitar margem de 150% sobre venda'
  );
  assert.throws(
    () => simulatePricing({ CT: 1800, CL: 1950, t: 0.8, v: 0.2 }),
    /Denominador não positivo/,
    'Deve rejeitar denominador não positivo (t + v >= 1)'
  );
  assert.throws(
    () => simulatePricing({ CT: -100, CL: 0, t: 0.28 }),
    /não pode ser negativo/,
    'Deve rejeitar custo negativo'
  );
  assert.throws(
    () => simulatePricing({ CT: NaN, CL: 0, t: 0.28 }),
    /inválido/,
    'Deve rejeitar NaN'
  );
  console.log('✔ T08 – Validações de entradas inválidas: todas rejeitadas corretamente');

  console.log('\n✅ TODOS OS 8 TESTES (T01–T08) PASSARAM COM 100% DE PRECISÃO!');
}

runTests();
