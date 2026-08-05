const puppeteer = require('puppeteer');
const fs = require('fs');

function getChromePath() {
  const paths = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Users\\' + process.env.USERNAME + '\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function formatCurrency(val) {
  if (val === undefined || val === null || isNaN(val)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
}

function numberToWordsBRL(value) {
  if (value === 0) return 'Zero reais';
  const units = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];
  const teens = ["dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const tens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const hundreds = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

  function convertGroup(n) {
    if (n === 0) return "";
    let parts = [];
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

  const integerPart = Math.floor(value);
  const centsPart = Math.round((value - integerPart) * 100);
  let parts = [];

  const millions = Math.floor(integerPart / 1000000);
  if (millions > 0) {
    parts.push(convertGroup(millions) + (millions === 1 ? " milhão" : " milhões"));
  }
  const thousands = Math.floor((integerPart % 1000000) / 1000);
  if (thousands > 0) {
    if (thousands === 1) {
      parts.push("mil");
    } else {
      parts.push(convertGroup(thousands) + " mil");
    }
  }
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

async function generateSolarPDF(docData, signatureDetails = null) {
  const details = docData.details || {};
  const company = details.company || docData.company || {};
  const client = details.client || docData.client || {};
  const solarSystem = details.solarSystem || {};
  const equipment = details.equipment || [];
  const commercial = details.commercial || {};
  const deadlines = details.deadlines || {};
  const warranties = details.warranties || {};
  const assets = details.assets || {};
  const customTexts = details.customTexts || {};
  const proposal = docData.proposal || {};

  const docNumber = docData.number || docData.id || '';
  const docDate = docData.date || new Date().toLocaleDateString('pt-BR');
  
  const rawFinalValue = commercial.finalValue || commercial.grossValue || 0;
  const valueInWords = commercial.valueInWords || numberToWordsBRL(rawFinalValue);
  
  const clientName = client.name || docData.client || 'Cliente';
  const clientCity = client.city || 'Sua Cidade';
  const clientState = client.state || 'UF';
  const generationText = `${solarSystem.monthlyGeneration || 0} ${solarSystem.generationUnit || 'kWh/mês'}`;

  // Header sub-template
  const headerHtml = `
    <div class="header-fixed">
      <div class="header-left">
        ${assets.qrCodeUrl 
          ? `<img src="${assets.qrCodeUrl}" class="header-qr" />` 
          : `<div class="header-qr-placeholder">QR</div>`}
        <div>
          <span class="header-comp-name">${company.tradeName || company.legalName || 'VEELUEN SOLUTIONS'}</span>
          ${company.instagram ? `<span style="font-size: 7px; color: #9ca3af; display: block; font-weight: bold; margin-top: 1px;">Insta: ${company.instagram}</span>` : ''}
        </div>
      </div>
      <div class="header-right">
        <div class="header-title-small">Proposta de Usina Solar</div>
        <div class="header-doc-num">Nº ${docNumber}</div>
      </div>
    </div>
  `;

  // Footer sub-template
  const footerHtml = `
    <div class="footer-fixed">
      <span>${company.tradeName || company.legalName || 'Veeluen Solutions'} • ${company.website || 'www.veeluensolutions.com.br'} • ${company.email || 'contato@veeluensolutions.com.br'}</span>
      <span class="footer-gold">Documento Oficial</span>
    </div>
  `;

  // Signature Block
  let finalSignatureSection = `
    <div class="signature-row">
      <div class="signature-box">
        ${assets.signatureUrl ? `<img src="${assets.signatureUrl}" class="signature-img" />` : `<div style="height: 30px;"></div>`}
        <span class="signature-name">${company.responsibleName || 'Responsável Técnico'}</span><br>
        <span class="signature-title">${company.responsibleRole || 'Engenheiro Responsável'}</span>
      </div>
      <div class="signature-box">
        <div style="height: 30px;"></div>
        <span class="signature-name">${clientName}</span><br>
        <span class="signature-title">Aceite / Assinatura do Cliente</span>
      </div>
    </div>
  `;

  if (signatureDetails && signatureDetails.status === 'Aceito') {
    const signedDate = signatureDetails.signed_at 
      ? new Date(signatureDetails.signed_at).toLocaleString('pt-BR') 
      : 'Não informada';
    finalSignatureSection = `
      <div class="signature-row">
        <div class="signature-box">
          ${assets.signatureUrl ? `<img src="${assets.signatureUrl}" class="signature-img" />` : `<div style="height: 30px;"></div>`}
          <span class="signature-name">${company.responsibleName || 'Responsável Técnico'}</span><br>
          <span class="signature-title">${company.responsibleRole || 'Engenheiro Responsável'}</span>
        </div>
        <div class="signature-box" style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 5px; background-color: #fdfbf7; text-align: left;">
          <div style="font-size: 7px; color: #374151; line-height: 1.3;">
            <strong>Status:</strong> Assinado Eletronicamente<br>
            <strong>Signatário:</strong> ${signatureDetails.signer_name || 'Desconhecido'}<br>
            <strong>Documento:</strong> ${signatureDetails.signer_document || 'Não informado'}<br>
            <strong>Data/Hora:</strong> ${signedDate}<br>
            <strong>IP:</strong> ${signatureDetails.signer_ip || 'Não detectado'}
          </div>
          ${signatureDetails.signer_signature ? `<img src="${signatureDetails.signer_signature}" style="max-height: 25px; margin-top: 3px; display: block;" />` : ''}
        </div>
      </div>
    `;
  }

  // Equipment table rows
  const tableRowsHtml = equipment.map((eq, idx) => `
    <tr>
      <td style="text-align: center; font-weight: bold; width: 35px;">${eq.quantity || 0}</td>
      <td style="font-weight: bold; color: #0a192f;">${eq.name || eq.description || '-'}</td>
      <td>${eq.brand || '-'}</td>
      <td style="text-align: center;">${eq.power || '-'}</td>
      <td style="text-align: right; font-weight: bold;">${eq.warranty || '-'}</td>
    </tr>
  `).join('');

  // Manufacturer logos
  let partnerLogosHtml = '';
  if (assets.partnerLogos && assets.partnerLogos.length > 0) {
    partnerLogosHtml = assets.partnerLogos.map(logo => `<img src="${logo}" style="height: 18px; max-width: 50px; object-fit: contain;" />`).join('');
  } else {
    partnerLogosHtml = `<span style="font-size: 7px; color: #9ca3af;">Fabricantes Parceiros Homologados</span>`;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        @page {
          size: A4;
          margin: 0;
        }
        body {
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          margin: 0;
          padding: 0;
          color: #374151;
          background-color: #ffffff;
          -webkit-print-color-adjust: exact;
        }
        .page {
          width: 210mm;
          height: 297mm;
          box-sizing: border-box;
          position: relative;
          overflow: hidden;
          page-break-after: always;
          background-color: #ffffff;
        }
        .page:last-child {
          page-break-after: avoid;
        }
        
        /* Page 1 Cover */
        .cover-top {
          height: 140mm;
          width: 100%;
          background-color: #0a192f;
          position: relative;
          overflow: hidden;
        }
        .cover-top img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .cover-placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
          color: #ffffff;
          font-size: 24px;
          font-weight: bold;
          letter-spacing: 2px;
        }
        .cover-middle-bar {
          height: 6px;
          background-color: #b07d3b;
        }
        .cover-bottom {
          padding: 20mm 20mm 15mm 20mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          height: calc(297mm - 146mm);
          box-sizing: border-box;
        }
        .cover-badge {
          background-color: #0a192f;
          color: #ffffff;
          font-size: 8px;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          padding: 5px 10px;
          border-radius: 3px;
          display: inline-block;
          margin-bottom: 8px;
        }
        .cover-title {
          font-size: 24px;
          color: #0a192f;
          font-weight: bold;
          line-height: 1.2;
          margin: 4px 0;
        }
        .cover-subtitle {
          font-size: 12px;
          color: #b07d3b;
          font-weight: bold;
        }
        .cover-client {
          margin-top: 12px;
          border-left: 3px solid #b07d3b;
          padding-left: 12px;
        }
        .cover-client-label {
          font-size: 7px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
        }
        .cover-client-name {
          font-size: 15px;
          color: #0a192f;
          font-weight: bold;
        }
        .cover-client-detail {
          font-size: 8.5px;
          color: #4b5563;
          margin-top: 2px;
        }
        .cover-meta {
          display: flex;
          gap: 30px;
          margin-top: 15px;
        }
        .cover-meta-item {
          display: flex;
          flex-direction: column;
        }
        .cover-meta-label {
          font-size: 7px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
        }
        .cover-meta-val {
          font-size: 9px;
          color: #0a192f;
          font-weight: bold;
          margin-top: 2px;
        }
        .cover-footer {
          border-top: 1px solid #e5e7eb;
          padding-top: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 7.5px;
          color: #9ca3af;
        }
        .cover-logo-img {
          height: 20px;
          object-fit: contain;
        }

        /* Fixed elements */
        .header-fixed {
          position: absolute;
          top: 15mm;
          left: 15mm;
          right: 15mm;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1.5px solid #b07d3b;
          padding-bottom: 6px;
          height: 12mm;
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .header-qr {
          height: 10mm;
          width: 10mm;
          object-fit: contain;
        }
        .header-qr-placeholder {
          height: 10mm;
          width: 10mm;
          background-color: #0a192f;
          color: #d4a373;
          display: flex;
          justify-content: center;
          align-items: center;
          font-size: 8px;
          font-weight: bold;
          border-radius: 4px;
        }
        .header-comp-name {
          font-size: 8.5px;
          font-weight: bold;
          color: #0a192f;
          text-transform: uppercase;
        }
        .header-right {
          text-align: right;
        }
        .header-title-small {
          font-size: 6.5px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
        }
        .header-doc-num {
          font-size: 8.5px;
          font-weight: bold;
          color: #0a192f;
          margin-top: 1px;
        }
        .footer-fixed {
          position: absolute;
          bottom: 10mm;
          left: 15mm;
          right: 15mm;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid #e5e7eb;
          padding-top: 6px;
          font-size: 7.5px;
          color: #9ca3af;
        }
        .footer-gold {
          color: #b07d3b;
          font-weight: bold;
        }

        /* Content blocks */
        .content-box {
          padding: 32mm 15mm 18mm 15mm;
          height: 100%;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .section-subtitle {
          font-size: 7.5px;
          color: #b07d3b;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          margin-bottom: 2px;
        }
        .section-title {
          font-size: 15px;
          color: #0a192f;
          font-weight: bold;
          margin: 0;
        }
        .section-underline {
          height: 2px;
          background-color: #b07d3b;
          width: 40px;
          margin-bottom: 15px;
        }

        /* Diagram / Benefits Grid */
        .diagram {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 18px;
        }
        .diagram-step {
          flex: 1;
          background-color: #f0f4f8;
          border-radius: 6px;
          padding: 8px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .diagram-badge {
          height: 16px;
          width: 16px;
          background-color: #0a192f;
          color: #ffffff;
          border-radius: 50%;
          display: flex;
          justify-content: center;
          align-items: center;
          font-size: 8.5px;
          font-weight: bold;
          margin-bottom: 4px;
        }
        .diagram-text {
          font-size: 7.5px;
          color: #374151;
          line-height: 1.35;
        }
        .benefits-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        .benefit-card {
          background-color: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          padding: 8px;
          display: flex;
          gap: 8px;
          align-items: flex-start;
        }
        .benefit-icon {
          font-size: 12px;
        }
        .benefit-title {
          font-size: 8.5px;
          font-weight: bold;
          color: #0a192f;
          margin: 0 0 2px 0;
        }
        .benefit-desc {
          font-size: 7.5px;
          color: #6b7280;
          line-height: 1.3;
          margin: 0;
        }

        /* Scope */
        .scope-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .scope-item {
          display: flex;
          align-items: center;
          background-color: #e8f5e9;
          border-left: 4px solid #81c784;
          border-radius: 0 6px 6px 0;
          padding: 10px 15px;
          gap: 12px;
        }
        .scope-icon {
          font-size: 14px;
        }
        .scope-title {
          font-size: 9px;
          font-weight: bold;
          color: #0a192f;
          margin: 0;
        }
        .scope-desc {
          font-size: 8px;
          color: #2e7d32;
          margin: 1px 0 0 0;
          line-height: 1.35;
        }

        /* Technical Proposal */
        .info-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 6px;
          margin-bottom: 10px;
        }
        .info-card {
          background-color: #fdfbf7;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          padding: 6px;
        }
        .info-card-label {
          font-size: 6.5px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
        }
        .info-card-val {
          font-size: 8px;
          font-weight: bold;
          color: #0a192f;
          margin-top: 1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        table.solar-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          overflow: hidden;
          margin-bottom: 10px;
        }
        table.solar-table th {
          background-color: #0a192f;
          color: #d4a373;
          font-size: 7.5px;
          font-weight: bold;
          text-transform: uppercase;
          padding: 5px 8px;
          text-align: left;
        }
        table.solar-table td {
          font-size: 7.5px;
          padding: 5px 8px;
          color: #374151;
          border-bottom: 1px solid #e5e7eb;
        }
        table.solar-table tr:nth-child(even) {
          background-color: #f9fafb;
        }
        .img-grid {
          display: flex;
          justify-content: space-between;
          gap: 6px;
          margin-bottom: 10px;
        }
        .img-card {
          flex: 1;
          height: 35px;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          background-color: #f9fafb;
          display: flex;
          justify-content: center;
          align-items: center;
          overflow: hidden;
        }
        .img-card img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .img-card span {
          font-size: 6.5px;
          color: #9ca3af;
        }
        .invest-box {
          background-color: #0a192f;
          border-radius: 6px;
          padding: 10px 15px;
          color: #ffffff;
          margin-bottom: 10px;
        }
        .invest-label {
          font-size: 7px;
          color: #d4a373;
          font-weight: bold;
          text-transform: uppercase;
        }
        .invest-row {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-top: 1px;
        }
        .invest-val {
          font-size: 15px;
          color: #b07d3b;
          font-weight: bold;
        }
        .invest-method {
          font-size: 8.5px;
          font-weight: bold;
          text-transform: uppercase;
        }
        .invest-words {
          font-size: 7.5px;
          color: #cbd5e1;
          font-style: italic;
          margin-top: 2px;
          display: block;
        }
        .signature-row {
          display: flex;
          justify-content: space-between;
          gap: 30px;
          margin-top: 10px;
        }
        .signature-box {
          flex: 1;
          border-top: 1px solid #cbd5e1;
          padding-top: 4px;
          text-align: center;
        }
        .signature-name {
          font-size: 7.5px;
          font-weight: bold;
          color: #0a192f;
        }
        .signature-title {
          font-size: 6.5px;
          color: #9ca3af;
        }
        .signature-img {
          height: 25px;
          object-fit: contain;
          margin: 0 auto 1px auto;
          display: block;
        }
        .partners-bar {
          border-top: 1px solid #e5e7eb;
          padding-top: 6px;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 20px;
        }

        /* Terms */
        .terms-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .term-card {
          background-color: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          padding: 10px;
        }
        .term-title {
          font-size: 9px;
          font-weight: bold;
          color: #0a192f;
          text-transform: uppercase;
          margin-bottom: 2px;
        }
        .term-text {
          font-size: 7.5px;
          color: #4b5563;
          line-height: 1.3;
          margin: 0;
        }
        .conclusion-text {
          font-size: 8px;
          color: #4b5563;
          line-height: 1.35;
          text-align: justify;
          margin-top: 8px;
        }
        .slogan {
          font-size: 10px;
          color: #b07d3b;
          font-weight: bold;
          text-align: center;
          margin-top: 12px;
          text-transform: uppercase;
        }
        .valid-until {
          font-size: 7px;
          color: #9ca3af;
          font-weight: bold;
          text-align: center;
          text-transform: uppercase;
          margin-top: 5px;
        }
      </style>
    </head>
    <body>
      
      <!-- PÁGINA 1: CAPA -->
      <div class="page">
        <div class="cover-top">
          ${assets.coverImageUrl 
            ? `<img src="${assets.coverImageUrl}" />` 
            : `<div class="cover-placeholder">ENERGIA SOLAR</div>`}
        </div>
        <div class="cover-middle-bar"></div>
        <div class="cover-bottom">
          <div>
            <div class="cover-badge">Proposta Comercial</div>
            <div class="cover-title">${customTexts.coverTitle || 'PROPOSTA DE SISTEMA FOTOVOLTAICO'}</div>
            <div class="cover-subtitle">${company.tradeName || company.legalName || 'Veeluen Solutions'}</div>
            
            <div class="cover-client">
              <div class="cover-client-label">Preparado para</div>
              <div class="cover-client-name">${clientName}</div>
              ${client.responsibleName ? `<div class="cover-client-detail">A/C: ${client.responsibleName}</div>` : ''}
              ${client.document ? `<div class="cover-client-detail">CPF/CNPJ: ${client.document}</div>` : ''}
              ${client.address ? `<div class="cover-client-detail">${client.address}, ${client.city}/${client.state}</div>` : ''}
            </div>
          </div>
          
          <div>
            <div class="cover-meta">
              <div class="cover-meta-item">
                <span class="cover-meta-label">Data</span>
                <span class="cover-meta-val">${new Date(proposal.issueDate || Date.now()).toLocaleDateString('pt-BR')}</span>
              </div>
              <div class="cover-meta-item">
                <span class="cover-meta-label">Proposta</span>
                <span class="cover-meta-val">Nº ${docNumber}</span>
              </div>
              <div class="cover-meta-item">
                <span class="cover-meta-label">Validade</span>
                <span class="cover-meta-val">${new Date(proposal.expirationDate || Date.now()).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>
            
            <div class="cover-footer">
              <span>${company.address || ''}, ${company.city || ''}/${company.state || ''}</span>
              ${company.logoUrl 
                ? `<img src="${company.logoUrl}" class="cover-logo-img" />` 
                : `<span style="font-weight: bold; color: #0a192f;">${company.tradeName || 'LOGO'}</span>`}
            </div>
          </div>
        </div>
      </div>

      <!-- PÁGINA 2: COMO FUNCIONA -->
      <div class="page">
        ${headerHtml}
        <div class="content-box">
          <div>
            <span class="section-subtitle">Tecnologia & Sustentabilidade</span>
            <h2 class="section-title">${customTexts.solarHowItWorksTitle || 'Como funciona a energia solar'}</h2>
            <div class="section-underline"></div>
            
            <div class="diagram">
              <div class="diagram-step">
                <div class="diagram-badge">A</div>
                <div class="diagram-text">A luz solar atinge os painéis gerando energia CC.</div>
              </div>
              <div class="diagram-step">
                <div class="diagram-badge">B</div>
                <div class="diagram-text">A energia é enviada ao inversor solar.</div>
              </div>
              <div class="diagram-step">
                <div class="diagram-badge">C</div>
                <div class="diagram-text">O inversor converte a energia para consumo (CA).</div>
              </div>
              <div class="diagram-step">
                <div class="diagram-badge">D</div>
                <div class="diagram-text">A energia é consumida e o excedente vai para a rede.</div>
              </div>
            </div>
            
            <span class="section-subtitle" style="margin-top: 15px; display: block;">Principais Vantagens</span>
            <h2 class="section-title">Alguns Benefícios</h2>
            <div class="section-underline"></div>
            
            <div class="benefits-grid">
              <div class="benefit-card">
                <span class="benefit-icon">💰</span>
                <div>
                  <h4 class="benefit-title">Redução imediata na conta</h4>
                  <p class="benefit-desc">Economize até 95% do seu consumo total de energia elétrica todos os meses.</p>
                </div>
              </div>
              <div class="benefit-card">
                <span class="benefit-icon">⌛</span>
                <div>
                  <h4 class="benefit-title">Longa durabilidade</h4>
                  <p class="benefit-desc">Painéis solares funcionam por mais de 25-30 anos com necessidade mínima de manutenção.</p>
                </div>
              </div>
              <div class="benefit-card">
                <span class="benefit-icon">🛡️</span>
                <div>
                  <h4 class="benefit-title">Investimento seguro</h4>
                  <p class="benefit-desc">Excelente retorno financeiro quando comparado a aplicações financeiras tradicionais.</p>
                </div>
              </div>
              <div class="benefit-card">
                <span class="benefit-icon">🔑</span>
                <div>
                  <h4 class="benefit-title">Garantias de fábrica</h4>
                  <p class="benefit-desc">Prazos longos de garantia assegurados pelos maiores fabricantes mundiais.</p>
                </div>
              </div>
              <div class="benefit-card">
                <span class="benefit-icon">🏡</span>
                <div>
                  <h4 class="benefit-title">Valorização de patrimônio</h4>
                  <p class="benefit-desc">Casas e comércios equipados com usinas solares possuem maior valor de mercado.</p>
                </div>
              </div>
              <div class="benefit-card">
                <span class="benefit-icon">🌱</span>
                <div>
                  <h4 class="benefit-title">Energia limpa</h4>
                  <p class="benefit-desc">Contribua para a redução de emissão de gases de efeito estufa e preserve a natureza.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${footerHtml}
      </div>

      <!-- PÁGINA 3: ESCOPO DOS SERVIÇOS -->
      <div class="page">
        ${headerHtml}
        <div class="content-box">
          <div>
            <span class="section-subtitle">Nossas Etapas</span>
            <h2 class="section-title">${customTexts.servicesTitle || 'Cuidamos de tudo para você'}</h2>
            <div class="section-underline"></div>
            
            <div class="scope-list">
              <div class="scope-item">
                <span class="scope-icon">📋</span>
                <div>
                  <h4 class="scope-title">PROJETO & ENGENHARIA</h4>
                  <p class="scope-desc">Memorial descritivo, dimensionamento e diagramas desenvolvidos por engenheiro credenciado.</p>
                </div>
              </div>
              <div class="scope-item">
                <span class="scope-icon">🔧</span>
                <div>
                  <h4 class="scope-title">INSTALAÇÃO CERTIFICADA</h4>
                  <p class="scope-desc">Montagem e conexões elétricas feitas por profissionais treinados sob normas regulamentadoras.</p>
                </div>
              </div>
              <div class="scope-item">
                <span class="scope-icon">🚚</span>
                <div>
                  <h4 class="scope-title">LOGÍSTICA TOTAL</h4>
                  <p class="scope-desc">Seguro de transporte e entrega dos componentes diretamente na sua propriedade.</p>
                </div>
              </div>
              <div class="scope-item">
                <span class="scope-icon">📱</span>
                <div>
                  <h4 class="scope-title">MONITORAMENTO WI-FI</h4>
                  <p class="scope-desc">Aplicativo para celular que permite acompanhar a geração diária e mensal da sua usina em tempo real.</p>
                </div>
              </div>
              <div class="scope-item">
                <span class="scope-icon">⚡</span>
                <div>
                  <h4 class="scope-title">HOMOLOGAÇÃO NA CONCESSIONÁRIA</h4>
                  <p class="scope-desc">Burocracia técnica cuidada por nós junto à concessionária para ativação segura e troca do relógio.</p>
                </div>
              </div>
              <div class="scope-item">
                <span class="scope-icon">🛠️</span>
                <div>
                  <h4 class="scope-title">SUPORTE E MANUTENÇÃO</h4>
                  <p class="scope-desc">Disponibilidade de assistência especializada para limpezas periódicas e inspeção geral de cabos.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${footerHtml}
      </div>

      <!-- PÁGINA 4: PROPOSTA PERSONALIZADA -->
      <div class="page">
        ${headerHtml}
        <div class="content-box">
          <div>
            <span class="section-subtitle">Dimensionamento Técnico</span>
            <h2 class="section-title">Equipamentos & Dimensionamento</h2>
            <div class="section-underline"></div>
            
            <div class="info-grid">
              <div class="info-card">
                <span class="info-card-label">Cliente</span>
                <div class="info-card-val">${clientName}</div>
              </div>
              <div class="info-card">
                <span class="info-card-label">Instalação</span>
                <div class="info-card-val">${clientCity}/${clientState}</div>
              </div>
              <div class="info-card">
                <span class="info-card-label">Geração</span>
                <div class="info-card-val">${generationText}</div>
              </div>
              <div class="info-card">
                <span class="info-card-label">Potência</span>
                <div class="info-card-val">${solarSystem.installedPowerKwp || 0} kWp</div>
              </div>
              <div class="info-card">
                <span class="info-card-label">Área Nec.</span>
                <div class="info-card-val">${solarSystem.requiredArea || '-'} m²</div>
              </div>
              <div class="info-card">
                <span class="info-card-label">Painéis</span>
                <div class="info-card-val">${solarSystem.moduleQuantity || 0} un.</div>
              </div>
            </div>
            
            <table class="solar-table">
              <thead>
                <tr>
                  <th style="text-align: center; width: 35px;">Qtd</th>
                  <th>Equipamento</th>
                  <th>Marca</th>
                  <th style="text-align: center; width: 60px;">Potência</th>
                  <th style="text-align: right; width: 80px;">Garantia</th>
                </tr>
              </thead>
              <tbody>
                ${tableRowsHtml || '<tr><td colspan="5" style="text-align:center">Nenhum equipamento cadastrado</td></tr>'}
              </tbody>
            </table>
            
            <div class="img-grid">
              ${assets.equipmentImages && assets.equipmentImages.length > 0 
                ? assets.equipmentImages.slice(0, 4).map(img => `<div class="img-card"><img src="${img}" /></div>`).join('')
                : `
                  <div class="img-card"><span>Módulos</span></div>
                  <div class="img-card"><span>Inversor</span></div>
                  <div class="img-card"><span>Estruturas</span></div>
                  <div class="img-card"><span>String Box</span></div>
                `
              }
            </div>
            
            <p style="font-size: 7px; color: #9ca3af; margin: 0 0 8px 0;">
              * Prazos e fretes estimados: instalação em ${deadlines.installationDeadline || '1 a 7 dias'} contados após ${deadlines.deadlineStartCondition || 'aprovação do projeto'}.
            </p>
            
            <div class="invest-box">
              <span class="invest-label">Investimento Total na Usina</span>
              <div class="invest-row">
                <span class="invest-val">${formatCurrency(rawFinalValue)}</span>
                <span class="invest-method">${(commercial.paymentMethod || 'à vista').toUpperCase()}</span>
              </div>
              <span class="invest-words">(${valueInWords})</span>
            </div>
            
            <p style="font-size: 8.5px; font-weight: bold; color: #0a192f; text-align: center; margin: 0 0 10px 0;">
              ${customTexts.commercialCallToAction || 'Escolha a nossa empresa. Garantia, qualidade e segurança para seu patrimônio.'}
            </p>
            
            ${finalSignatureSection}
          </div>
          
          <div class="partners-bar">
            ${partnerLogosHtml}
          </div>
        </div>
        ${footerHtml}
      </div>

      <!-- PÁGINA 5: SEGURANÇA E CONFIANÇA -->
      <div class="page">
        ${headerHtml}
        <div class="content-box">
          <div>
            <span class="section-subtitle">Segurança & Prazos</span>
            <h2 class="section-title">${customTexts.securityTitle || `Segurança e confiança na sua compra com a ${company.tradeName || 'nossa empresa'}`}</h2>
            <div class="section-underline"></div>
            
            <div class="terms-list">
              <div class="term-card">
                <h4 class="term-title">1. Facilidade e Garantia na Compra</h4>
                <p class="term-text">
                  ${commercial.downPaymentPercentage 
                    ? `Com ${commercial.downPaymentPercentage}% de entrada, o projeto será iniciado conforme as condições contratuais estabelecidas.`
                    : 'A usina solar será implantada de acordo com as formas de pagamento combinadas, garantindo segurança no andamento financeiro.'}
                </p>
              </div>
              
              <div class="term-card">
                <h4 class="term-title">2. Equipamentos de Alta Qualidade</h4>
                <p class="term-text">
                  Trabalhamos com marcas homologadas internacionalmente. Módulos solares com garantia de geração de ${warranties.moduleWarranty || '30 anos'} e inversores com ${warranties.inverterWarranty || '25 anos'}.
                </p>
              </div>
              
              <div class="term-card">
                <h4 class="term-title">3. Garantia de Instalação</h4>
                <p class="term-text">
                  Nossas equipes são qualificadas e cumprem rigorosamente as normas NR-10 e NR-35. Sua instalação possui garantia técnica estendida de ${warranties.installationWarranty || '2 anos'} sobre os serviços prestados.
                </p>
              </div>
            </div>
            
            <p class="conclusion-text">
              ${customTexts.closingText || 'Energia sustentável também representa segurança, economia e valorização do patrimônio. Conte com uma empresa preparada para oferecer tecnologia, durabilidade e atendimento especializado.'}
            </p>
            
            <div class="slogan">
              ${customTexts.slogan || `${company.tradeName || 'Veeluen'} — O futuro da energia está em boas mãos.`}
            </div>
            
            <div class="valid-until">
              Proposta Válida até ${new Date(proposal.expirationDate || Date.now()).toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>
        ${footerHtml}
      </div>
      
    </body>
    </html>
  `;

  const puppeteerOptions = {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  };
  const chromePath = getChromePath();
  if (chromePath) puppeteerOptions.executablePath = chromePath;

  const browser = await puppeteer.launch(puppeteerOptions);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: {
        top: '0mm',
        bottom: '0mm',
        left: '0mm',
        right: '0mm'
      },
      printBackground: true
    });
    return pdfBuffer;
  } finally {
    await browser.close();
  }
}

async function generatePDF(title, content, signatureDetails = null) {
  // Parse JSON content if possible
  let docData = {
    title: title || 'Documento',
    client: 'Cliente',
    type: 'Proposta',
    service: 'Serviço',
    date: new Date().toLocaleDateString('pt-BR'),
    value: 'R$ 0,00',
    details: {
      objective: '',
      scope: '',
      activities: [],
      items: [],
      deadline: '',
      validity: '30 dias',
      paymentTerms: '',
      observations: ''
    }
  };

  let isJsonContent = false;
  if (content && typeof content === 'string') {
    try {
      const parsed = JSON.parse(content);
      docData = {
        ...docData,
        ...parsed,
        details: {
          ...docData.details,
          ...(parsed.details || {})
        }
      };
      isJsonContent = true;
    } catch (e) {
      // Content is not JSON, fallback to treating it as plain text in the objective/content
      docData.details.objective = content;
    }
  } else if (content && typeof content === 'object') {
    docData = {
      ...docData,
      ...content,
      details: {
        ...docData.details,
        ...(content.details || {})
      }
    };
    isJsonContent = true;
  }

  if (docData.service === 'Energia Solar / Usina Fotovoltaica') {
    return generateSolarPDF(docData, signatureDetails);
  }

  // Format signature section
  let signatureSection = '';
  if (signatureDetails && signatureDetails.status === 'Aceito') {
    const signedDate = signatureDetails.signed_at 
      ? new Date(signatureDetails.signed_at).toLocaleString('pt-BR') 
      : 'Não informada';

    signatureSection = `
      <div class="signature-area">
        <div class="signature-title">Assinatura Eletrônica e Aceite</div>
        <div class="signature-grid">
          <div class="signature-box">
            <div class="signature-field"><span class="signature-label">Status:</span> Aceito e Assinado</div>
            <div class="signature-field"><span class="signature-label">Assinado por:</span> ${signatureDetails.signer_name || 'Desconhecido'}</div>
            <div class="signature-field"><span class="signature-label">E-mail:</span> ${signatureDetails.signer_email || 'Não informado'}</div>
            <div class="signature-field"><span class="signature-label">Documento (CPF/CNPJ):</span> ${signatureDetails.signer_document || 'Não informado'}</div>
            <div class="signature-field"><span class="signature-label">Data/Hora:</span> ${signedDate}</div>
            <div class="signature-field"><span class="signature-label">Endereço IP:</span> ${signatureDetails.signer_ip || 'Não detectado'}</div>
            ${signatureDetails.signer_signature ? `
              <div class="signature-field" style="margin-top: 15px; border-top: 1px dashed #e5e7eb; padding-top: 10px;">
                <span class="signature-label" style="display: block; margin-bottom: 5px;">Assinatura Digitalizada:</span>
                <img src="${signatureDetails.signer_signature}" style="max-height: 70px; display: block; margin-top: 5px;" />
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  } else {
    signatureSection = `
      <div class="signature-area">
        <div class="signature-title">Assinatura Eletrônica e Aceite</div>
        <div class="signature-field"><span class="signature-label">Status:</span> Aguardando Assinatura / Aceite do Cliente</div>
      </div>
    `;
  }

  // Generate investment table if there are items
  let investmentSection = '';
  const items = docData.details.items || [];
  if (items.length > 0) {
    const tableRows = items.map((item, idx) => `
      <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
        <td>${item.description || '-'}</td>
        <td class="center-text">${item.quantity || 0}</td>
        <td class="center-text">${item.unit || '-'}</td>
        <td class="right-text">${formatCurrency(item.unitValue)}</td>
        <td class="right-text font-bold">${formatCurrency(item.total)}</td>
      </tr>
    `).join('');

    const totalValue = items.reduce((sum, item) => sum + (item.total || 0), 0);

    investmentSection = `
      <div class="section-container" style="page-break-inside: avoid;">
        <div class="section-subtitle">Composição de valores</div>
        <div class="section-title">Investimento</div>
        <div class="section-underline"></div>
        <table>
          <thead>
            <tr>
              <th>Descrição do Serviço</th>
              <th class="center-text" style="width: 60px;">Qtd</th>
              <th class="center-text" style="width: 60px;">Un.</th>
              <th class="right-text" style="width: 110px;">Valor Unit.</th>
              <th class="right-text" style="width: 110px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="4" class="total-label">Valor Total do Investimento</td>
              <td class="right-text total-value">${formatCurrency(totalValue)}</td>
            </tr>
          </tfoot>
        </table>
        <div style="font-size: 9px; color: #94a3b8; margin-top: 10px;">
          * Valores expressos em Reais (BRL). Os preços são válidos pelo prazo indicado nas condições comerciais.
        </div>
      </div>
    `;
  }

  // Generate activities list
  let activitiesSection = '';
  const activities = docData.details.activities || [];
  if (activities.length > 0) {
    const activityItems = activities.map(act => act ? `
      <div class="activity-item">
        <span class="activity-bullet"></span>
        <span class="activity-text">${act}</span>
      </div>
    ` : '').join('');

    activitiesSection = `
      <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-top: 20px;">
        <div class="section-subtitle" style="margin-bottom: 10px;">Atividades inclusas</div>
        ${activityItems}
      </div>
    `;
  }

  // Render HTML template
  const clientName = docData.details.clientName || docData.client || 'Cliente';
  const clientContact = docData.details.clientContact || '';
  const clientCnpj = docData.details.clientCnpj || '';
  const clientAddress = docData.details.clientAddress || '';
  const clientPhone = docData.details.clientPhone || '';
  const validity = docData.details.validity || '30 dias';
  const deadline = docData.details.deadline || '';
  const paymentTerms = docData.details.paymentTerms || '';
  const observations = docData.details.observations || '';
  const docNumber = docData.number || docData.id || '';
  const docType = docData.type || 'Proposta';
  const docService = docData.service || 'Serviço';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        @page {
          size: A4;
          margin: 0;
        }
        body {
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          margin: 0;
          padding: 0;
          color: #374151;
          background-color: #ffffff;
          line-height: 1.6;
          -webkit-print-color-adjust: exact;
        }
        
        /* Cover Page */
        .cover-page {
          background-color: #0a192f;
          height: 100vh;
          width: 100vw;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
          page-break-after: always;
        }
        .cover-top-bar, .cover-bottom-bar {
          height: 8px;
          background-color: #b07d3b;
          width: 100%;
        }
        .cover-content {
          padding: 60px 50px;
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .cover-logo {
          height: 45px;
          align-self: flex-start;
        }
        .cover-badge {
          background-color: #b07d3b;
          color: #ffffff;
          padding: 6px 12px;
          font-size: 10px;
          font-weight: bold;
          letter-spacing: 2px;
          text-transform: uppercase;
          border-radius: 3px;
          display: inline-block;
          margin-top: 60px;
        }
        .cover-title {
          font-size: 32px;
          color: #ffffff;
          font-weight: bold;
          margin-top: 20px;
          margin-bottom: 5px;
          line-height: 1.25;
        }
        .cover-subtitle {
          font-size: 14px;
          color: #d4a373;
          margin-top: 5px;
        }
        .cover-divider {
          height: 2px;
          background-color: #b07d3b;
          width: 60px;
          margin-top: 25px;
          opacity: 0.5;
        }
        .cover-client-box {
          margin-top: 40px;
          border-left: 3px solid #b07d3b;
          padding-left: 15px;
        }
        .cover-client-label {
          font-size: 9px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .cover-client-name {
          font-size: 18px;
          color: #ffffff;
          font-weight: bold;
          margin-top: 4px;
        }
        .cover-client-detail {
          font-size: 10px;
          color: #d4a373;
          margin-top: 3px;
        }
        .cover-meta {
          display: flex;
          gap: 40px;
          margin-top: 40px;
        }
        .cover-meta-item {
          display: flex;
          flex-direction: column;
        }
        .cover-meta-label {
          font-size: 8px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .cover-meta-value {
          font-size: 11px;
          color: #ffffff;
          font-weight: bold;
          margin-top: 4px;
        }
        
        /* Content Pages */
        .content-container {
          padding: 100px 50px 80px 50px;
          position: relative;
          min-height: 100vh;
          box-sizing: border-box;
        }
        .header {
          position: fixed;
          top: 30px;
          left: 50px;
          right: 50px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #b07d3b;
          padding-bottom: 10px;
          height: 40px;
        }
        .header-logo {
          height: 30px;
        }
        .header-right {
          text-align: right;
        }
        .header-doc {
          font-size: 8px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .header-num {
          font-size: 10px;
          color: #0a192f;
          font-weight: bold;
          margin-top: 1px;
        }
        .footer {
          position: fixed;
          bottom: 30px;
          left: 50px;
          right: 50px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid #e5e7eb;
          padding-top: 10px;
          font-size: 8px;
          color: #9ca3af;
        }
        .footer-gold {
          color: #b07d3b;
          font-weight: bold;
        }
        
        /* Typography */
        .section-container {
          margin-bottom: 35px;
        }
        .section-title {
          font-size: 18px;
          color: #0a192f;
          font-weight: bold;
          margin-top: 5px;
          margin-bottom: 5px;
        }
        .section-subtitle {
          font-size: 9px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          margin-bottom: 2px;
        }
        .section-underline {
          height: 2px;
          background-color: #b07d3b;
          width: 40px;
          margin-bottom: 20px;
        }
        .body-text {
          font-size: 11px;
          color: #374151;
          margin-bottom: 12px;
          line-height: 1.7;
          text-align: justify;
        }
        .font-bold {
          font-weight: bold;
        }
        
        /* Callout Box */
        .callout-box {
          background-color: #fdfbf7;
          border-left: 3px solid #b07d3b;
          border-radius: 4px;
          padding: 15px;
          margin-bottom: 20px;
        }
        .callout-title {
          font-size: 10px;
          color: #b07d3b;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 5px;
        }
        .callout-text {
          font-size: 11px;
          color: #374151;
          line-height: 1.6;
        }
        
        /* Activity Checklist */
        .activity-item {
          display: flex;
          align-items: flex-start;
          margin-bottom: 8px;
        }
        .activity-bullet {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #b07d3b;
          margin-top: 6px;
          margin-right: 10px;
          flex-shrink: 0;
        }
        .activity-text {
          font-size: 11px;
          color: #374151;
          line-height: 1.5;
        }
        
        /* Table */
        table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          overflow: hidden;
          margin-top: 10px;
          margin-bottom: 15px;
        }
        th {
          background-color: #0a192f;
          color: #d4a373;
          font-size: 9px;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          padding: 10px 12px;
          text-align: left;
        }
        td {
          padding: 10px 12px;
          font-size: 10px;
          color: #374151;
          border-bottom: 1px solid #e5e7eb;
        }
        .alt-row {
          background-color: #f9fafb;
        }
        .center-text {
          text-align: center;
        }
        .right-text {
          text-align: right;
        }
        .total-row {
          background-color: #0a192f;
        }
        .total-row td {
          border-bottom: none;
          padding: 12px;
        }
        .total-label {
          font-size: 11px;
          color: #d4a373;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .total-value {
          font-size: 13px;
          color: #b07d3b;
          font-weight: bold;
        }
        
        /* Info Grid */
        .info-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 15px;
          margin-bottom: 20px;
        }
        .info-card {
          flex: 1;
          min-width: 45%;
          background-color: #fdfbf7;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          padding: 12px;
          box-sizing: border-box;
        }
        .info-card-label {
          font-size: 8px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 4px;
        }
        .info-card-value {
          font-size: 11px;
          color: #0a192f;
          font-weight: bold;
          line-height: 1.5;
        }
        
        /* Contact Footer */
        .contact-box {
          background-color: #0a192f;
          border-radius: 6px;
          padding: 20px;
          margin-top: 35px;
          page-break-inside: avoid;
        }
        .contact-title {
          font-size: 11px;
          color: #b07d3b;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          margin-bottom: 12px;
        }
        .contact-grid {
          display: flex;
          justify-content: space-between;
          gap: 20px;
        }
        .contact-item {
          flex: 1;
        }
        .contact-label {
          font-size: 8px;
          color: #9ca3af;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          margin-bottom: 3px;
        }
        .contact-value {
          font-size: 10px;
          color: #ffffff;
          line-height: 1.5;
        }
        
        /* Signature Area */
        .signature-area {
          margin-top: 40px;
          page-break-inside: avoid;
          border-top: 1px dashed #cbd5e1;
          padding-top: 20px;
        }
        .signature-title {
          font-weight: bold;
          color: #0a192f;
          margin-bottom: 15px;
          font-size: 14px;
        }
        .signature-grid {
          display: flex;
          justify-content: space-between;
          gap: 20px;
        }
        .signature-box {
          flex: 1;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          padding: 15px;
          background-color: #fdfbf7;
          font-size: 11px;
        }
        .signature-field {
          margin-bottom: 6px;
        }
        .signature-label {
          font-weight: bold;
          color: #9ca3af;
          text-transform: uppercase;
          font-size: 8px;
          margin-right: 5px;
        }
      </style>
    </head>
    <body>
      
      <!-- COVER PAGE -->
      <div class="cover-page">
        <div class="cover-top-bar"></div>
        <div class="cover-content">
          <svg xmlns="http://www.w3.org/2000/svg" width="160" height="50" viewBox="0 0 160 50">
            <rect width="100%" height="100%" fill="#0a192f"/>
            <text x="10" y="32" fill="#ffffff" font-family="Arial" font-size="22" font-weight="bold">VEELUEN</text>
            <circle cx="130" cy="25" r="8" fill="#b07d3b"/>
          </svg>
          
          <div>
            <div class="cover-badge">${docType}</div>
            <div class="cover-title">${docData.title}</div>
            <div class="cover-subtitle">${docService}</div>
            <div class="cover-divider"></div>
            
            <div class="cover-client-box">
              <div class="cover-client-label">Preparado para</div>
              <div class="cover-client-name">${clientName}</div>
              ${clientContact ? `<div class="cover-client-detail">Att.: ${clientContact}</div>` : ''}
              ${clientCnpj ? `<div class="cover-client-detail">CNPJ: ${clientCnpj}</div>` : ''}
              ${clientAddress ? `<div class="cover-client-detail">${clientAddress}</div>` : ''}
            </div>
            
            <div class="cover-meta">
              <div class="cover-meta-item">
                <div class="cover-meta-label">Data</div>
                <div class="cover-meta-value">${docData.date || new Date().toLocaleDateString('pt-BR')}</div>
              </div>
              <div class="cover-meta-item">
                <div class="cover-meta-label">Documento</div>
                <div class="cover-meta-value">Nº ${docNumber}</div>
              </div>
              <div class="cover-meta-item">
                <div class="cover-meta-label">Validade</div>
                <div class="cover-meta-value">${validity}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="cover-bottom-bar"></div>
      </div>
      
      <!-- MAIN BODY PAGES CONTAINER -->
      <div class="content-container">
        <!-- HEADER (FIXED ON PRINT) -->
        <div class="header" fixed>
          <svg xmlns="http://www.w3.org/2000/svg" width="110" height="30" viewBox="0 0 160 50">
            <text x="10" y="32" fill="#0a192f" font-family="Arial" font-size="22" font-weight="bold">VEELUEN</text>
            <circle cx="130" cy="25" r="8" fill="#b07d3b"/>
          </svg>
          <div class="header-right">
            <div class="header-doc">${docType}</div>
            <div class="header-num">Nº ${docNumber}</div>
          </div>
        </div>
        
        <!-- FOOTER (FIXED ON PRINT) -->
        <div class="footer" fixed>
          <div>Veeluen Solutions • www.veeluensolutions.com.br</div>
          <div class="footer-gold">Documento Oficial</div>
        </div>

        <!-- ABOUT SECTION -->
        <div class="section-container" style="page-break-inside: avoid;">
          <div class="section-subtitle">Sobre a empresa</div>
          <div class="section-title">Veeluen Solutions</div>
          <div class="section-underline"></div>
          <div class="body-text">
            A <strong>Veeluen Solutions</strong> é uma empresa especializada em soluções ambientais, energéticas e de conformidade regulatória, com atuação em todo o território nacional. Nosso portfólio abrange serviços de engenharia ambiental, gestão de efluentes (ETE), energia solar, gestão de resíduos sólidos, ESG, laudos técnicos (NR-13) e muito mais.
          </div>
          <div class="body-text">
            Contamos com uma equipe multidisciplinar de engenheiros, consultores e especialistas comprometidos com a entrega de resultados sustentáveis, dentro dos prazos acordados e em conformidade com a legislação vigente.
          </div>
          <div class="callout-box">
            <div class="callout-title">Nossa Missão</div>
            <div class="callout-text">
              Oferecer soluções técnicas e ambientais inovadoras que transformem desafios regulatórios e operacionais em oportunidades de eficiência, competitividade e sustentabilidade para nossos clientes.
            </div>
          </div>
        </div>

        <!-- OBJECTIVE SECTION -->
        ${docData.details.objective ? `
          <div class="section-container" style="page-break-inside: avoid;">
            <div class="section-subtitle">Finalidade do documento</div>
            <div class="section-title">Objetivo da Proposta</div>
            <div class="section-underline"></div>
            <div class="body-text">
              O presente documento foi elaborado pela Veeluen Solutions com o objetivo de apresentar ao cliente <strong>${clientName}</strong> uma proposta formal para a execução dos serviços de <strong>${docService}</strong>.
            </div>
            <div class="callout-box">
              <div class="callout-title">Objetivo</div>
              <div class="callout-text">${docData.details.objective}</div>
            </div>
          </div>
        ` : ''}

        <!-- SCOPE SECTION -->
        ${docData.details.scope ? `
          <div class="section-container" style="page-break-inside: avoid;">
            <div class="section-subtitle">Detalhamento dos serviços</div>
            <div class="section-title">Escopo Técnico</div>
            <div class="section-underline"></div>
            <div class="body-text">${docData.details.scope}</div>
            ${activitiesSection}
          </div>
        ` : ''}

        <!-- INVESTMENT TABLE -->
        ${investmentSection}

        <!-- COMMERCIAL CONDITIONS -->
        <div class="section-container" style="page-break-inside: avoid;">
          <div class="section-subtitle">Termos e acordos</div>
          <div class="section-title">Condições Comerciais</div>
          <div class="section-underline"></div>
          <div class="info-grid">
            <div class="info-card">
              <div class="info-card-label">Prazo de Execução</div>
              <div class="info-card-value">${deadline || '-'}</div>
            </div>
            <div class="info-card">
              <div class="info-card-label">Validade da Proposta</div>
              <div class="info-card-value">${validity || '-'}</div>
            </div>
            <div class="info-card" style="min-width: 100%;">
              <div class="info-card-label">Forma de Pagamento</div>
              <div class="info-card-value">${paymentTerms || '-'}</div>
            </div>
          </div>
          
          ${observations ? `
            <div style="border-top: 1px solid #e5e7eb; padding-top: 15px; margin-top: 15px;">
              <div class="section-subtitle" style="margin-bottom: 8px;">Observações</div>
              <div class="callout-box">
                <div class="callout-text">${observations}</div>
              </div>
            </div>
          ` : ''}
          
          <div class="body-text" style="font-size: 9px; color: #9ca3af; margin-top: 15px;">
            Esta proposta foi elaborada com base nas informações fornecidas pelo cliente e nas condições de mercado vigentes na data de emissão. Quaisquer alterações no escopo dos serviços poderão resultar em revisão dos valores apresentados.
          </div>
          
          <!-- Contact Box -->
          <div class="contact-box">
            <div class="contact-title">Entre em contato</div>
            <div class="contact-grid">
              <div class="contact-item">
                <div class="contact-label">Empresa</div>
                <div class="contact-value">Veeluen Solutions</div>
              </div>
              <div class="contact-item">
                <div class="contact-label">E-mail</div>
                <div class="contact-value">contato@veeluensolutions.com.br</div>
              </div>
              ${clientPhone ? `
                <div class="contact-item">
                  <div class="contact-label">WhatsApp / Telefone</div>
                  <div class="contact-value">${clientPhone}</div>
                </div>
              ` : ''}
              <div class="contact-item">
                <div class="contact-label">Website</div>
                <div class="contact-value">www.veeluensolutions.com.br</div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- SIGNATURE SECTION -->
        ${signatureSection}
        
      </div>
      
    </body>
    </html>
  `;

  const puppeteerOptions = {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  };
  const chromePath = getChromePath();
  if (chromePath) puppeteerOptions.executablePath = chromePath;

  const browser = await puppeteer.launch(puppeteerOptions);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: {
        top: '0mm',
        bottom: '0mm',
        left: '0mm',
        right: '0mm'
      },
      printBackground: true
    });
    return pdfBuffer;
  } finally {
    await browser.close();
  }
}

module.exports = { generatePDF };
