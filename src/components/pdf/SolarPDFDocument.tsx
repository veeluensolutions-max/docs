import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  Link,
} from "@react-pdf/renderer";
import { numberToWordsBRL } from "@/lib/extenso";

// ─── Colors ─────────────────────────────────────────────────────────────────
const C = {
  navy: "#0a192f",
  gold: "#b07d3b",
  goldLight: "#d4a373",
  cream: "#fdfbf7",
  lightGray: "#f9fafb",
  midGray: "#9ca3af",
  darkGray: "#374151",
  white: "#ffffff",
  border: "#cbd5e1",
  greenBg: "#e8f5e9",
  greenText: "#2e7d32",
  greenLight: "#81c784",
  divider: "#e2e8f0",
  blueBg: "#f0f4f8"
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", backgroundColor: C.white, position: "relative" },
  
  // Custom fixed pages (to enforce strict page breaks and formatting)
  a4Page: {
    width: "210mm",
    height: "297mm",
    paddingTop: 85,
    paddingBottom: 65,
    paddingHorizontal: 36,
    position: "relative",
    flexDirection: "column"
  },

  // Cover Page Specifics
  coverPage: { 
    backgroundColor: C.white, 
    flexDirection: "column", 
    position: "relative",
    width: "210mm",
    height: "297mm",
    justifyContent: "space-between"
  },
  coverImageContainer: {
    height: "140mm",
    width: "210mm",
    position: "relative",
    backgroundColor: C.navy,
    overflow: "hidden"
  },
  coverImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover"
  },
  coverImgPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: C.navy,
    justifyContent: "center",
    alignItems: "center"
  },
  coverPlaceholderTitle: {
    fontSize: 24,
    color: C.white,
    fontFamily: "Helvetica-Bold"
  },
  coverMiddleBar: {
    height: 5,
    backgroundColor: C.gold,
    width: "100%"
  },
  coverBottomContent: {
    flex: 1,
    paddingHorizontal: 40,
    paddingVertical: 25,
    justifyContent: "space-between"
  },
  coverTitleSection: {
    flexDirection: "column"
  },
  coverBadge: {
    backgroundColor: C.navy,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: "flex-start",
    borderRadius: 3,
    marginBottom: 8
  },
  coverBadgeText: {
    fontSize: 9,
    color: C.white,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 2,
    textTransform: "uppercase"
  },
  coverTitle: {
    fontSize: 28,
    color: C.navy,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1.2
  },
  coverSubtitle: {
    fontSize: 13,
    color: C.gold,
    fontFamily: "Helvetica-Bold",
    marginTop: 4
  },
  coverClientBox: {
    marginTop: 15,
    borderLeftWidth: 3,
    borderLeftColor: C.gold,
    paddingLeft: 12
  },
  coverClientLabel: {
    fontSize: 8,
    color: C.midGray,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  coverClientName: {
    fontSize: 15,
    color: C.navy,
    fontFamily: "Helvetica-Bold",
    marginTop: 3
  },
  coverClientDetail: {
    fontSize: 9,
    color: C.darkGray,
    fontFamily: "Helvetica",
    marginTop: 2
  },
  coverMeta: {
    flexDirection: "row",
    gap: 30,
    marginTop: 15
  },
  coverMetaItem: {
    flexDirection: "column"
  },
  coverMetaLabel: {
    fontSize: 7,
    color: C.midGray,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  coverMetaValue: {
    fontSize: 9,
    color: C.navy,
    fontFamily: "Helvetica-Bold",
    marginTop: 2
  },
  coverFooter: {
    borderTopWidth: 1,
    borderTopColor: C.divider,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  coverFooterText: {
    fontSize: 8,
    color: C.midGray,
    fontFamily: "Helvetica"
  },
  coverLogo: {
    height: 25,
    width: 90,
    objectFit: "contain"
  },

  // Fixed Header
  header: { 
    position: "absolute", 
    top: 25, 
    left: 36, 
    right: 36, 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "space-between", 
    paddingBottom: 8, 
    borderBottomWidth: 1.5, 
    borderBottomColor: C.gold 
  },
  headerLogo: { width: 90, height: 25, objectFit: "contain" },
  headerRight: { alignItems: "flex-end" },
  headerDoc: { fontSize: 7, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  headerNum: { fontSize: 9, color: C.navy, fontFamily: "Helvetica-Bold", marginTop: 2 },
  headerQr: { width: 30, height: 30, objectFit: "contain", marginRight: 10 },
  headerCompanyInfo: { fontSize: 7, color: C.darkGray, fontFamily: "Helvetica", marginTop: 1 },

  // Fixed Footer
  footer: { 
    position: "absolute", 
    bottom: 25, 
    left: 36, 
    right: 36, 
    paddingVertical: 8, 
    borderTopWidth: 1, 
    borderTopColor: C.divider, 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center" 
  },
  footerText: { fontSize: 7, color: C.midGray, fontFamily: "Helvetica" },
  footerGold: { fontSize: 7, color: C.gold, fontFamily: "Helvetica-Bold" },

  // Content styles
  sectionSubtitle: { fontSize: 8, color: C.gold, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 4 },
  sectionTitle: { fontSize: 16, color: C.navy, fontFamily: "Helvetica-Bold", marginBottom: 5 },
  sectionUnderline: { height: 2, backgroundColor: C.gold, width: 40, marginBottom: 15 },
  bodyText: { fontSize: 8, color: C.darkGray, fontFamily: "Helvetica", lineHeight: 1.4 },
  
  // Page 2: Diagram / Cards
  diagramContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
    marginBottom: 20
  },
  diagramStep: {
    flex: 1,
    backgroundColor: C.blueBg,
    borderRadius: 6,
    padding: 10,
    marginHorizontal: 4,
    alignItems: "center"
  },
  diagramBadge: {
    backgroundColor: C.navy,
    borderRadius: 12,
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6
  },
  diagramBadgeText: {
    color: C.white,
    fontSize: 10,
    fontFamily: "Helvetica-Bold"
  },
  diagramText: {
    fontSize: 8,
    color: C.darkGray,
    textAlign: "center",
    lineHeight: 1.4,
    fontFamily: "Helvetica"
  },

  benefitsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 5
  },
  benefitCard: {
    width: "48%",
    backgroundColor: C.lightGray,
    borderRadius: 6,
    padding: 10,
    borderWidth: 1,
    borderColor: C.divider,
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start"
  },
  benefitIcon: {
    fontSize: 12,
    color: C.gold,
    fontFamily: "Helvetica-Bold",
    marginTop: 1
  },
  benefitContent: {
    flex: 1
  },
  benefitTitle: {
    fontSize: 9,
    color: C.navy,
    fontFamily: "Helvetica-Bold"
  },
  benefitDesc: {
    fontSize: 7.5,
    color: C.darkGray,
    marginTop: 2,
    lineHeight: 1.3
  },

  // Page 3: Escopo de Serviços
  scopeGrid: {
    flexDirection: "column",
    gap: 8,
    marginTop: 5
  },
  scopeBlock: {
    flexDirection: "row",
    backgroundColor: C.greenBg,
    borderRadius: 6,
    padding: 12,
    alignItems: "center",
    borderLeftWidth: 4,
    borderLeftColor: C.greenLight
  },
  scopeBlockIcon: {
    fontSize: 18,
    color: C.greenText,
    marginRight: 15,
    fontFamily: "Helvetica-Bold"
  },
  scopeBlockContent: {
    flex: 1
  },
  scopeBlockTitle: {
    fontSize: 10,
    color: C.navy,
    fontFamily: "Helvetica-Bold"
  },
  scopeBlockDesc: {
    fontSize: 8.5,
    color: C.greenText,
    marginTop: 2,
    lineHeight: 1.4
  },

  // Page 4: Proposta Personalizada
  infoCardRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 15
  },
  infoMiniCard: {
    flex: 1,
    minWidth: "30%",
    backgroundColor: C.cream,
    borderRadius: 4,
    padding: 8,
    borderWidth: 1,
    borderColor: C.divider
  },
  infoMiniCardLabel: {
    fontSize: 7,
    color: C.midGray,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase"
  },
  infoMiniCardVal: {
    fontSize: 9,
    color: C.navy,
    fontFamily: "Helvetica-Bold",
    marginTop: 2
  },

  table: {
    borderWidth: 1,
    borderColor: C.divider,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 15
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: C.navy,
    paddingVertical: 6,
    paddingHorizontal: 8
  },
  tableHeaderCell: {
    color: C.goldLight,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase"
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: "center"
  },
  tableRowAlt: {
    backgroundColor: C.lightGray
  },
  tableCell: {
    fontSize: 8,
    color: C.darkGray,
    fontFamily: "Helvetica"
  },
  tableCellBold: {
    fontSize: 8,
    color: C.navy,
    fontFamily: "Helvetica-Bold"
  },

  // Column Widths
  colQty: { width: "10%", textAlign: "center" },
  colEquip: { width: "45%" },
  colBrand: { width: "15%" },
  colPower: { width: "15%", textAlign: "center" },
  colWarranty: { width: "15%", textAlign: "center" },

  // Equipment images grid
  equipImagesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
    marginBottom: 15
  },
  equipImageCard: {
    flex: 1,
    height: 45,
    borderWidth: 1,
    borderColor: C.divider,
    borderRadius: 4,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: C.lightGray
  },
  equipImg: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  equipImgLabel: {
    fontSize: 6.5,
    color: C.midGray,
    fontFamily: "Helvetica",
    marginTop: 2,
    textAlign: "center"
  },

  // Commercial investment highlight box
  investmentBox: {
    backgroundColor: C.navy,
    borderRadius: 6,
    padding: 15,
    marginBottom: 15,
    flexDirection: "column"
  },
  investmentTitle: {
    fontSize: 8,
    color: C.goldLight,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  investmentValRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 4
  },
  investmentVal: {
    fontSize: 18,
    color: C.gold,
    fontFamily: "Helvetica-Bold"
  },
  investmentMethod: {
    fontSize: 10,
    color: C.white,
    fontFamily: "Helvetica-Bold"
  },
  investmentWords: {
    fontSize: 8,
    color: C.white,
    fontFamily: "Helvetica",
    marginTop: 4,
    fontStyle: "italic",
    opacity: 0.8
  },

  // Signatures Area
  sigArea: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
    gap: 30
  },
  sigBox: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 6,
    alignItems: "center"
  },
  sigText: {
    fontSize: 8,
    color: C.darkGray,
    fontFamily: "Helvetica",
    textAlign: "center"
  },
  sigTextBold: {
    fontSize: 8,
    color: C.navy,
    fontFamily: "Helvetica-Bold"
  },
  sigImage: {
    height: 35,
    width: 100,
    objectFit: "contain",
    marginBottom: 3
  },

  // Page 5: Terms and Confidence
  termsBox: {
    flexDirection: "column",
    gap: 12,
    marginTop: 5
  },
  termItem: {
    backgroundColor: C.lightGray,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: C.divider
  },
  termTitle: {
    fontSize: 10,
    color: C.navy,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
    textTransform: "uppercase"
  },
  termText: {
    fontSize: 8.5,
    color: C.darkGray,
    lineHeight: 1.4
  },
  
  conclusionText: {
    fontSize: 9,
    color: C.darkGray,
    lineHeight: 1.5,
    marginTop: 10,
    textAlign: "justify"
  },
  sloganText: {
    fontSize: 11,
    color: C.gold,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    marginTop: 15,
    letterSpacing: 1
  },
  validityText: {
    fontSize: 8,
    color: C.midGray,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    marginTop: 8,
    textTransform: "uppercase"
  },
  
  partnerLogosRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    marginTop: 15,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.divider
  },
  partnerLogoImg: {
    height: 20,
    width: 50,
    objectFit: "contain"
  }
});

// ─── Shared Header Sub-component ─────────────────────────────────────────────
interface HeaderProps {
  company: any;
  qrCodeUrl?: string;
  docNum: string;
}

function PageHeader({ company, qrCodeUrl, docNum }: HeaderProps) {
  const compName = company?.tradeName || company?.legalName || "VEELUEN SOLUTIONS";
  
  return (
    <View style={s.header} fixed>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {qrCodeUrl ? (
          <Image style={s.headerQr} src={qrCodeUrl} />
        ) : (
          <View style={[s.headerQr, { backgroundColor: C.navy, justifyContent: "center", alignItems: "center", borderRadius: 4 }]}>
            <Text style={{ color: C.white, fontSize: 6, fontFamily: "Helvetica-Bold" }}>QR</Text>
          </View>
        )}
        <View>
          <Text style={[s.headerDoc, { color: C.gold }]}>{compName}</Text>
          {company?.instagram && (
            <Text style={s.headerCompanyInfo}>Insta: {company.instagram}</Text>
          )}
        </View>
      </View>
      <View style={s.headerRight}>
        <Text style={s.headerDoc}>Proposta de Usina Solar</Text>
        <Text style={s.headerNum}>Nº {docNum}</Text>
        {company?.phone && (
          <Text style={s.headerCompanyInfo}>Fone: {company.phone}</Text>
        )}
      </View>
    </View>
  );
}

// ─── Shared Footer Sub-component ─────────────────────────────────────────────
function PageFooter({ company }: { company: any }) {
  const compName = company?.tradeName || company?.legalName || "Veeluen Solutions";
  const compWebsite = company?.website || "www.veeluensolutions.com.br";
  const compEmail = company?.email || "contato@veeluensolutions.com.br";
  
  return (
    <View style={s.footer} fixed>
      <Text style={s.footerText}>{compName} • {compWebsite} • {compEmail}</Text>
      <Text style={s.footerGold} render={({ pageNumber, totalPages }) => `Pág ${pageNumber}/${totalPages}`} />
    </View>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
interface Props {
  data: any;
}

export function SolarPDFDocument({ data }: Props) {
  // Destructure content
  const details = data?.details || {};
  const company = details.company || data?.company || {};
  const client = details.client || data?.client || {};
  const solarSystem = details.solarSystem || {};
  const equipment = details.equipment || [];
  const commercial = details.commercial || {};
  const deadlines = details.deadlines || {};
  const warranties = details.warranties || {};
  const assets = details.assets || {};
  const customTexts = details.customTexts || {};

  const docNumber = data?.number || data?.id || "SOLAR-2026-0001";
  const docDate = data?.date || new Date().toLocaleDateString("pt-BR");
  
  // Calculate value in words
  const rawFinalValue = commercial.finalValue || commercial.grossValue || 0;
  const valueInWords = commercial.valueInWords || numberToWordsBRL(rawFinalValue);
  
  const clientName = client.name || data?.client || "Cliente";
  const clientCity = client.city || "Sua Cidade";
  const clientState = client.state || "UF";
  
  // Format total generation
  const generationVal = solarSystem.monthlyGeneration || 0;
  const generationUnit = solarSystem.generationUnit || "kWh/mês";
  const generationText = `${generationVal} ${generationUnit}`;

  return (
    <Document
      title={data?.title || "Proposta Comercial Solar"}
      author={company.tradeName || "Veeluen Solutions"}
      subject="Energia Solar Fotovoltaica"
      creator="Veeluen Docs"
    >
      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 1 – CAPA
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.coverPage]}>
        <View style={s.coverImageContainer}>
          {assets.coverImageUrl ? (
            <Image style={s.coverImg} src={assets.coverImageUrl} />
          ) : (
            <View style={s.coverImgPlaceholder}>
              <Text style={s.coverPlaceholderTitle}>ENERGIA SOLAR</Text>
            </View>
          )}
        </View>
        <View style={s.coverMiddleBar} />
        
        <View style={s.coverBottomContent}>
          <View style={s.coverTitleSection}>
            <View style={s.coverBadge}>
              <Text style={s.coverBadgeText}>Proposta Comercial</Text>
            </View>
            <Text style={s.coverTitle}>{customTexts.coverTitle || "PROPOSTA DE SISTEMA FOTOVOLTAICO"}</Text>
            <Text style={s.coverSubtitle}>{company.tradeName || company.legalName || "Veeluen Solutions"}</Text>
            
            <View style={s.coverClientBox}>
              <Text style={s.coverClientLabel}>Preparado para</Text>
              <Text style={s.coverClientName}>{clientName}</Text>
              {client.responsibleName && (
                <Text style={s.coverClientDetail}>A/C: {client.responsibleName}</Text>
              )}
              {client.document && (
                <Text style={s.coverClientDetail}>CPF/CNPJ: {client.document}</Text>
              )}
              {client.address && (
                <Text style={s.coverClientDetail}>{client.address}, {client.city} - {client.state}</Text>
              )}
            </View>
          </View>
          
          <View>
            <View style={s.coverMeta}>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Data</Text>
                <Text style={s.coverMetaValue}>{docDate}</Text>
              </View>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Proposta</Text>
                <Text style={s.coverMetaValue}>Nº {docNumber}</Text>
              </View>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Validade</Text>
                <Text style={s.coverMetaValue}>
                  {data?.expirationDate 
                    ? new Date(data.expirationDate).toLocaleDateString("pt-BR") 
                    : (details.validity || "30 dias")}
                </Text>
              </View>
            </View>
            
            <View style={s.coverFooter}>
              <Text style={s.coverFooterText}>
                {company.address ? `${company.address}, ${company.city}/${company.state}` : "Sua Empresa Endereço"}
              </Text>
              {company.logoUrl ? (
                <Image style={s.coverLogo} src={company.logoUrl} />
              ) : (
                <Text style={[s.coverFooterText, { fontFamily: "Helvetica-Bold" }]}>
                  {company.tradeName || "LOGO"}
                </Text>
              )}
            </View>
          </View>
        </View>
      </Page>

      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 2 – COMO FUNCIONA A ENERGIA SOLAR
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.a4Page]}>
        <PageHeader company={company} qrCodeUrl={assets.qrCodeUrl} docNum={docNumber} />
        
        <View style={{ flex: 1, justifyContent: "space-between" }}>
          <View>
            <Text style={s.sectionSubtitle}>Tecnologia & Sustentabilidade</Text>
            <Text style={s.sectionTitle}>{customTexts.solarHowItWorksTitle || "Como funciona a energia solar"}</Text>
            <View style={s.sectionUnderline} />
            
            <View style={s.diagramContainer}>
              <View style={s.diagramStep}>
                <View style={s.diagramBadge}><Text style={s.diagramBadgeText}>A</Text></View>
                <Text style={s.diagramText}>A luz solar atinge os módulos fotovoltaicos e gera energia elétrica CC.</Text>
              </View>
              <View style={s.diagramStep}>
                <View style={s.diagramBadge}><Text style={s.diagramBadgeText}>B</Text></View>
                <Text style={s.diagramText}>A energia produzida é encaminhada ao inversor solar.</Text>
              </View>
              <View style={s.diagramStep}>
                <View style={s.diagramBadge}><Text style={s.diagramBadgeText}>C</Text></View>
                <Text style={s.diagramText}>O inversor converte a energia para o padrão utilizado no imóvel (CA).</Text>
              </View>
              <View style={s.diagramStep}>
                <View style={s.diagramBadge}><Text style={s.diagramBadgeText}>D</Text></View>
                <Text style={s.diagramText}>A energia é usada localmente e o excedente é injetado na rede elétrica.</Text>
              </View>
            </View>
            
            <Text style={[s.sectionSubtitle, { marginTop: 10 }]}>Principais Vantagens</Text>
            <Text style={s.sectionTitle}>Alguns Benefícios</Text>
            <View style={s.sectionUnderline} />
            
            <View style={s.benefitsGrid}>
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>$</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Redução de até 95% na conta</Text>
                  <Text style={s.benefitDesc}>Economize imediatamente e proteja-se contra os aumentos tarifários.</Text>
                </View>
              </View>
              
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>⌛</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Longa vida útil</Text>
                  <Text style={s.benefitDesc}>Os painéis possuem durabilidade superior a 25/30 anos com baixíssima manutenção.</Text>
                </View>
              </View>
              
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>🛡️</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Baixo risco de investimento</Text>
                  <Text style={s.benefitDesc}>Retorno financeiro garantido e atrativo se comparado a outras aplicações.</Text>
                </View>
              </View>
              
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>⚿</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Longas garantias</Text>
                  <Text style={s.benefitDesc}>Garantias de fabricação e desempenho asseguradas pelos fabricantes.</Text>
                </View>
              </View>
              
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>🏠</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Valorização imediata do imóvel</Text>
                  <Text style={s.benefitDesc}>Casas e comércios com usina solar são mais valorizados no mercado.</Text>
                </View>
              </View>
              
              <View style={s.benefitCard}>
                <Text style={s.benefitIcon}>🌱</Text>
                <View style={s.benefitContent}>
                  <Text style={s.benefitTitle}>Energia 100% limpa e renovável</Text>
                  <Text style={s.benefitDesc}>Redução direta de emissões de CO₂ e impacto ecológico positivo.</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
        
        <PageFooter company={company} />
      </Page>

      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 3 – ESCOPO DOS SERVIÇOS
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.a4Page]}>
        <PageHeader company={company} qrCodeUrl={assets.qrCodeUrl} docNum={docNumber} />
        
        <View style={{ flex: 1, justifyContent: "space-between" }}>
          <View>
            <Text style={s.sectionSubtitle}>Nossas Etapas</Text>
            <Text style={s.sectionTitle}>{customTexts.servicesTitle || "Cuidamos de tudo para você"}</Text>
            <View style={s.sectionUnderline} />
            
            <View style={s.scopeGrid}>
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>📝</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>PROJETO & ENGENHARIA</Text>
                  <Text style={s.scopeBlockDesc}>Dimensionamento, elaboração de diagramas, memorial técnico e responsabilidade de engenheiro credenciado.</Text>
                </View>
              </View>
              
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>🔨</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>INSTALAÇÃO PROFISSIONAL</Text>
                  <Text style={s.scopeBlockDesc}>Montagem da estrutura, fixação dos painéis e conexão elétrica executada por profissionais certificados.</Text>
                </View>
              </View>
              
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>🚚</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>LOGÍSTICA INTEGRADA</Text>
                  <Text style={s.scopeBlockDesc}>Transporte seguro, entrega monitorada e seguro total de carga dos equipamentos até o seu endereço.</Text>
                </View>
              </View>
              
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>📱</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>MONITORAMENTO WI-FI</Text>
                  <Text style={s.scopeBlockDesc}>Aplicativo mobile para acompanhar a geração de energia diária e mensal da usina em tempo real.</Text>
                </View>
              </View>
              
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>⚡</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>HOMOLOGAÇÃO JUNTO À CONCESSIONÁRIA</Text>
                  <Text style={s.scopeBlockDesc}>Cuidamos de toda a parte burocrática até a aprovação e troca do medidor bidirecional.</Text>
                </View>
              </View>
              
              <View style={s.scopeBlock}>
                <Text style={s.scopeBlockIcon}>🛠️</Text>
                <View style={s.scopeBlockContent}>
                  <Text style={s.scopeBlockTitle}>SUPORTE & MANUTENÇÃO</Text>
                  <Text style={s.scopeBlockDesc}>Assistência técnica qualificada e planos especiais de manutenção preventiva periódica.</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
        
        <PageFooter company={company} />
      </Page>

      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 4 – PROPOSTA PERSONALIZADA
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.a4Page]}>
        <PageHeader company={company} qrCodeUrl={assets.qrCodeUrl} docNum={docNumber} />
        
        <View style={{ flex: 1, flexDirection: "column", justifyContent: "space-between" }}>
          <View>
            <Text style={s.sectionSubtitle}>Dados Técnicos</Text>
            <Text style={s.sectionTitle}>Dimensionamento & Equipamentos</Text>
            <View style={s.sectionUnderline} />
            
            <View style={s.infoCardRow}>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Cliente</Text>
                <Text style={s.infoMiniCardVal}>{clientName}</Text>
              </View>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Instalação</Text>
                <Text style={s.infoMiniCardVal}>{clientCity} - {clientState}</Text>
              </View>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Geração Estimada</Text>
                <Text style={s.infoMiniCardVal}>{generationText}</Text>
              </View>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Potência Usina</Text>
                <Text style={s.infoMiniCardVal}>{solarSystem.installedPowerKwp || 0} kWp</Text>
              </View>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Área Necessária</Text>
                <Text style={s.infoMiniCardVal}>{solarSystem.requiredArea || "-"} m²</Text>
              </View>
              <View style={s.infoMiniCard}>
                <Text style={s.infoMiniCardLabel}>Quantidade Painéis</Text>
                <Text style={s.infoMiniCardVal}>{solarSystem.moduleQuantity || 0} módulos</Text>
              </View>
            </View>
            
            {/* Table Equipment */}
            <View style={s.table}>
              <View style={s.tableHeader}>
                <Text style={[s.tableHeaderCell, s.colQty]}>Qtd</Text>
                <Text style={[s.tableHeaderCell, s.colEquip]}>Equipamento</Text>
                <Text style={[s.tableHeaderCell, s.colBrand]}>Marca</Text>
                <Text style={[s.tableHeaderCell, s.colPower]}>Potência</Text>
                <Text style={[s.tableHeaderCell, s.colWarranty]}>Garantia</Text>
              </View>
              
              {equipment.length > 0 ? (
                equipment.map((item: any, idx: number) => (
                  <View key={idx} style={[s.tableRow, idx % 2 === 1 ? s.tableRowAlt : {}]}>
                    <Text style={[s.tableCell, s.colQty]}>{item.quantity || 0}</Text>
                    <Text style={[s.tableCellBold, s.colEquip]}>{item.name || item.description || "-"}</Text>
                    <Text style={[s.tableCell, s.colBrand]}>{item.brand || "-"}</Text>
                    <Text style={[s.tableCell, s.colPower]}>{item.power || "-"}</Text>
                    <Text style={[s.tableCell, s.colWarranty]}>{item.warranty || "-"}</Text>
                  </View>
                ))
              ) : (
                <View style={s.tableRow}>
                  <Text style={[s.tableCell, { flex: 1, textAlign: "center" }]}>Nenhum equipamento adicionado</Text>
                </View>
              )}
            </View>
            
            {/* Equipment Images */}
            <View style={s.equipImagesRow}>
              {assets.equipmentImages && assets.equipmentImages.length > 0 ? (
                assets.equipmentImages.slice(0, 5).map((imgUrl: string, idx: number) => (
                  <View key={idx} style={s.equipImageCard}>
                    <Image style={s.equipImg} src={imgUrl} />
                  </View>
                ))
              ) : (
                <>
                  <View style={s.equipImageCard}>
                    <Text style={s.equipImgLabel}>Módulos</Text>
                  </View>
                  <View style={s.equipImageCard}>
                    <Text style={s.equipImgLabel}>Inversor</Text>
                  </View>
                  <View style={s.equipImageCard}>
                    <Text style={s.equipImgLabel}>Estrutura</Text>
                  </View>
                  <View style={s.equipImageCard}>
                    <Text style={s.equipImgLabel}>String Box</Text>
                  </View>
                </>
              )}
            </View>
            
            {/* Deadlines short text */}
            <Text style={[s.bodyText, { fontSize: 8, color: C.darkGray, marginBottom: 12 }]}>
              * Prazo de instalação estimado: {deadlines.installationDeadline || "1 a 7 dias úteis"} contado {deadlines.deadlineStartCondition || "após assinatura do contrato"}.
            </Text>
            
            {/* Commercial Box */}
            <View style={s.investmentBox}>
              <Text style={s.investmentTitle}>Valor Total do Investimento</Text>
              <View style={s.investmentValRow}>
                <Text style={s.investmentVal}>
                  {rawFinalValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </Text>
                <Text style={s.investmentMethod}>
                  {(commercial.paymentMethod || "À VISTA").toUpperCase()}
                </Text>
              </View>
              <Text style={s.investmentWords}>
                ({valueInWords})
              </Text>
            </View>
            
            {/* Custom CTA */}
            {customTexts.commercialCallToAction ? (
              <Text style={[s.bodyText, { fontSize: 8.5, color: C.navy, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 15 }]}>
                {customTexts.commercialCallToAction}
              </Text>
            ) : (
              <Text style={[s.bodyText, { fontSize: 8.5, color: C.navy, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 15 }]}>
                Escolha a {company.tradeName || "nossa empresa"}. Garantia, qualidade e segurança para seu patrimônio.
              </Text>
            )}
            
            {/* Signatures Area */}
            <View style={s.sigArea}>
              <View style={s.sigBox}>
                {assets.signatureUrl ? (
                  <Image style={s.sigImage} src={assets.signatureUrl} />
                ) : (
                  <View style={{ height: 35 }} />
                )}
                <Text style={s.sigTextBold}>{company.responsibleName || "Responsável técnico"}</Text>
                <Text style={s.sigText}>{company.tradeName || "Sua Empresa"}</Text>
              </View>
              <View style={s.sigBox}>
                {data.status === "Aceito" && data.signer_signature ? (
                  <Image style={s.sigImage} src={data.signer_signature} />
                ) : (
                  <View style={{ height: 35 }} />
                )}
                <Text style={s.sigTextBold}>{clientName}</Text>
                <Text style={s.sigText}>Aceite / Assinatura do Cliente</Text>
              </View>
            </View>
          </View>
        </View>
        
        {/* Logos Partners */}
        <View style={s.partnerLogosRow}>
          {assets.partnerLogos && assets.partnerLogos.length > 0 ? (
            assets.partnerLogos.slice(0, 4).map((logo: string, idx: number) => (
              <Image key={idx} style={s.partnerLogoImg} src={logo} />
            ))
          ) : (
            <Text style={{ fontSize: 7, color: C.midGray }}>Fabricantes Parceiros homologados e de alta confiança</Text>
          )}
        </View>
        
        <PageFooter company={company} />
      </Page>

      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 5 – SEGURANÇA, CONFIANÇA E CONDIÇÕES
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.a4Page]}>
        <PageHeader company={company} qrCodeUrl={assets.qrCodeUrl} docNum={docNumber} />
        
        <View style={{ flex: 1, justifyContent: "space-between" }}>
          <View>
            <Text style={s.sectionSubtitle}>Garantias & Termos</Text>
            <Text style={s.sectionTitle}>
              {customTexts.securityTitle || `Segurança e confiança na sua compra com a ${company.tradeName || "nossa empresa"}`}
            </Text>
            <View style={s.sectionUnderline} />
            
            <View style={s.termsBox}>
              <View style={s.termItem}>
                <Text style={s.termTitle}>1. Facilidade e Garantia na Compra</Text>
                <Text style={s.termText}>
                  {commercial.downPaymentPercentage 
                    ? `Com ${commercial.downPaymentPercentage}% de entrada, o projeto será iniciado conforme as condições estabelecidas nesta proposta e no contrato.`
                    : `Sua usina solar será implantada mediante as condições comerciais estabelecidas de pagamento, garantindo transparência no fluxo financeiro.`}
                </Text>
              </View>
              
              <View style={s.termItem}>
                <Text style={s.termTitle}>2. Equipamentos de Alta Qualidade</Text>
                <Text style={s.termText}>
                  {warranties.moduleWarranty || warranties.inverterWarranty 
                    ? `Os equipamentos fornecidos possuem garantias asseguradas pelos fabricantes: Módulos com ${warranties.moduleWarranty || "30 anos"} e Inversor com ${warranties.inverterWarranty || "25 anos"}.`
                    : "Os equipamentos fornecidos possuem garantias de fabricação de longa duração e desempenho de acordo com as especificações e certificados do fabricante."}
                </Text>
              </View>
              
              <View style={s.termItem}>
                <Text style={s.termTitle}>3. Garantia de Instalação</Text>
                <Text style={s.termText}>
                  A instalação será executada por equipe técnica altamente qualificada seguindo todas as normas brasileiras de segurança (NR-10 e NR-35).
                  O serviço contará com garantia de instalação de {warranties.installationWarranty || "2 anos"}.
                </Text>
              </View>
            </View>
            
            <Text style={s.conclusionText}>
              {customTexts.closingText || "Energia sustentável também representa segurança, economia e valorização do patrimônio. Conte com uma empresa preparada para oferecer tecnologia, durabilidade e atendimento especializado."}
            </Text>
            
            <Text style={s.sloganText}>
              {customTexts.slogan || `${company.tradeName || "Veeluen"} — O futuro da energia está em boas mãos.`}
            </Text>
            
            <Text style={s.validityText}>
              PROPOSTA VÁLIDA ATÉ {data.expirationDate ? new Date(data.expirationDate).toLocaleDateString("pt-BR") : (details.validity || "último dia útil do mês")}
            </Text>
          </View>
        </View>
        
        <PageFooter company={company} />
      </Page>
    </Document>
  );
}
