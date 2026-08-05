// src/lib/extenso.ts

const units = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];
const teens = ["dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const tens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const hundreds = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function convertGroup(n: number): string {
  if (n === 0) return "";
  let parts: string[] = [];
  
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  
  if (h > 0) {
    if (h === 1 && t === 0 && u === 0) {
      parts.push("cem");
    } else {
      parts.push(hundreds[h]);
    }
  }
  
  if (t === 1) {
    parts.push(teens[u]);
  } else {
    if (t > 1) {
      parts.push(tens[t]);
    }
    if (u > 0) {
      parts.push(units[u]);
    }
  }
  
  return parts.join(" e ");
}

export function numberToWordsBRL(value: number): string {
  if (value === 0) return "Zero reais";
  
  const integerPart = Math.floor(value);
  const centsPart = Math.round((value - integerPart) * 100);
  
  let parts: string[] = [];
  
  // Millions
  const millions = Math.floor(integerPart / 1000000);
  if (millions > 0) {
    parts.push(convertGroup(millions) + (millions === 1 ? " milhão" : " milhões"));
  }
  
  // Thousands
  const thousands = Math.floor((integerPart % 1000000) / 1000);
  if (thousands > 0) {
    if (thousands === 1) {
      parts.push("mil");
    } else {
      parts.push(convertGroup(thousands) + " mil");
    }
  }
  
  // Hundreds/Tens/Units
  const remainder = integerPart % 1000;
  if (remainder > 0) {
    parts.push(convertGroup(remainder));
  }
  
  let result = "";
  if (parts.length > 0) {
    const isSingleReals = integerPart === 1;
    const millionsOnly = millions > 0 && thousands === 0 && remainder === 0;
    
    if (parts.length > 1) {
      const last = parts.pop();
      const needsE = remainder > 0 && (remainder < 100 || remainder % 100 === 0);
      result = parts.join(", ") + (needsE ? " e " : " ") + last;
    } else {
      result = parts[0];
    }
    
    result += millionsOnly ? " de reais" : (isSingleReals ? " real" : " reais");
  }
  
  if (centsPart > 0) {
    const centsText = convertGroup(centsPart) + (centsPart === 1 ? " centavo" : " centavos");
    if (result) {
      result += " e " + centsText;
    } else {
      result = centsText;
    }
  }
  
  return result.charAt(0).toUpperCase() + result.slice(1);
}
