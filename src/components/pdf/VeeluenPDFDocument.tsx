import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import { VeeluenDocument } from "@/types/document";
import { SolarPDFDocument } from "./SolarPDFDocument";

// ─── Colors ─────────────────────────────────────────────────────────────────
const C = {
  navy: "#0a192f",
  gold: "#b07d3b",
  goldLight: "#d4a373",
  cream: "#fdfbf7",
  lightGray: "#f5f5f5",
  midGray: "#9ca3af",
  darkGray: "#374151",
  white: "#ffffff",
  border: "#e5e7eb",
  tableHead: "#0a192f",
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", backgroundColor: C.white, position: "relative" },
  contentPage: {
    paddingTop: 85, // Push body content below fixed header
    paddingBottom: 65, // Push body content above fixed footer
    paddingHorizontal: 36,
  },

  // Header
  header: { 
    position: "absolute", 
    top: 20, 
    left: 36, 
    right: 36, 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "space-between", 
    paddingBottom: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: C.gold 
  },
  headerLogo: { width: 110, height: 32, objectFit: "contain" },
  headerRight: { alignItems: "flex-end" },
  headerDoc: { fontSize: 8, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  headerNum: { fontSize: 9, color: C.navy, fontFamily: "Helvetica-Bold", marginTop: 2 },

  // Footer
  footer: { 
    position: "absolute", 
    bottom: 20, 
    left: 36, 
    right: 36, 
    paddingVertical: 10, 
    borderTopWidth: 1, 
    borderTopColor: C.border, 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center" 
  },
  footerText: { fontSize: 7, color: C.midGray, fontFamily: "Helvetica" },
  footerGold: { fontSize: 7, color: C.gold, fontFamily: "Helvetica-Bold" },

  // Body
  body: { paddingTop: 10, paddingBottom: 20 },

  // Cover Page
  coverPage: { backgroundColor: C.navy, flexDirection: "column", position: "relative" },
  coverTopBar: { height: 6, backgroundColor: C.gold, width: "100%" },
  coverContent: { flex: 1, paddingHorizontal: 50, paddingTop: 50, paddingBottom: 50, justifyContent: "space-between" },
  coverLogo: { width: 160, height: 50, objectFit: "contain" },
  coverBadge: { marginTop: 70, backgroundColor: C.gold, paddingHorizontal: 12, paddingVertical: 5, alignSelf: "flex-start", borderRadius: 3 },
  coverBadgeText: { fontSize: 9, color: C.white, fontFamily: "Helvetica-Bold", letterSpacing: 2, textTransform: "uppercase" },
  coverTitle: { fontSize: 30, color: C.white, fontFamily: "Helvetica-Bold", marginTop: 20, lineHeight: 1.3 },
  coverSubtitle: { fontSize: 12, color: C.goldLight, fontFamily: "Helvetica", marginTop: 8 },
  coverDivider: { height: 1.5, backgroundColor: C.gold, width: 60, marginTop: 28, opacity: 0.5 },
  coverClientBox: { marginTop: 30, borderLeftWidth: 3, borderLeftColor: C.gold, paddingLeft: 14 },
  coverClientLabel: { fontSize: 8, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  coverClientName: { fontSize: 16, color: C.white, fontFamily: "Helvetica-Bold", marginTop: 4 },
  coverClientDetail: { fontSize: 9, color: C.goldLight, fontFamily: "Helvetica", marginTop: 3 },
  coverMeta: { flexDirection: "row", gap: 30, marginTop: 20 },
  coverMetaItem: { flexDirection: "column" },
  coverMetaLabel: { fontSize: 7, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  coverMetaValue: { fontSize: 10, color: C.white, fontFamily: "Helvetica-Bold", marginTop: 3 },
  coverBottomBar: { height: 6, backgroundColor: C.gold, width: "100%" },

  // Section title
  sectionTitle: { fontSize: 16, color: C.navy, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  sectionUnderline: { height: 2, backgroundColor: C.gold, width: 40, marginBottom: 18 },
  sectionSubtitle: { fontSize: 9, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 16 },

  // Text
  bodyText: { fontSize: 10, color: C.darkGray, fontFamily: "Helvetica", lineHeight: 1.7, marginBottom: 10 },
  bold: { fontFamily: "Helvetica-Bold" },

  // Callout box
  calloutBox: { backgroundColor: C.cream, borderLeftWidth: 3, borderLeftColor: C.gold, borderRadius: 4, padding: 14, marginBottom: 14 },
  calloutTitle: { fontSize: 9, color: C.gold, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1, marginBottom: 5 },
  calloutText: { fontSize: 10, color: C.darkGray, fontFamily: "Helvetica", lineHeight: 1.6 },

  // Activity list
  activityItem: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  activityBullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.gold, marginTop: 3, marginRight: 10 },
  activityText: { fontSize: 10, color: C.darkGray, fontFamily: "Helvetica", lineHeight: 1.5, flex: 1 },

  // Table
  tableWrapper: { marginTop: 4, marginBottom: 20, borderRadius: 4, overflow: "hidden", borderWidth: 1, borderColor: C.border },
  tableHeader: { flexDirection: "row", backgroundColor: C.tableHead, paddingHorizontal: 8, paddingVertical: 10 },
  tableHeaderCell: { fontSize: 8, color: C.goldLight, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8 },
  tableRow: { flexDirection: "row", paddingHorizontal: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.border },
  tableRowAlt: { backgroundColor: C.lightGray },
  tableCell: { fontSize: 9, color: C.darkGray, fontFamily: "Helvetica" },
  tableCellBold: { fontSize: 9, color: C.navy, fontFamily: "Helvetica-Bold" },

  // Column widths
  colDesc: { flex: 4 },
  colQty: { flex: 1, textAlign: "center" },
  colUnit: { flex: 1, textAlign: "center" },
  colUnitVal: { flex: 2, textAlign: "right" },
  colTotal: { flex: 2, textAlign: "right" },

  // Total row
  totalRow: { flexDirection: "row", backgroundColor: C.navy, paddingHorizontal: 8, paddingVertical: 12, borderRadius: 4, marginTop: 8 },
  totalLabel: { flex: 6, fontSize: 11, color: C.goldLight, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  totalValue: { flex: 2, fontSize: 13, color: C.gold, fontFamily: "Helvetica-Bold", textAlign: "right" },

  // Info grid
  infoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  infoCard: { flex: 1, minWidth: "45%", backgroundColor: C.cream, borderRadius: 4, padding: 12, borderWidth: 1, borderColor: C.border },
  infoCardLabel: { fontSize: 8, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 },
  infoCardValue: { fontSize: 10, color: C.navy, fontFamily: "Helvetica-Bold", lineHeight: 1.5 },

  // Contact footer box
  contactBox: { backgroundColor: C.navy, borderRadius: 6, padding: 18, marginTop: 20 },
  contactTitle: { fontSize: 10, color: C.gold, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 12 },
  contactGrid: { flexDirection: "row", gap: 20 },
  contactItem: { flex: 1 },
  contactLabel: { fontSize: 7, color: C.midGray, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 3 },
  contactValue: { fontSize: 9, color: C.white, fontFamily: "Helvetica", lineHeight: 1.5 },
});

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatCurrency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ─── Sub-components ──────────────────────────────────────────────────────────
function PageHeader({ docNum, type }: { docNum: string; type: string }) {
  return (
    <View style={s.header} fixed>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image style={s.headerLogo} src="/logo.png" />
      <View style={s.headerRight}>
        <Text style={s.headerDoc}>{type || ''}</Text>
        <Text style={s.headerNum}>Nº {docNum || ''}</Text>
      </View>
    </View>
  );
}

function PageFooter() {
  return (
    <View style={s.footer} fixed>
      <Text style={s.footerText}>Veeluen Solutions • www.veeluensolutions.com.br • contato@veeluensolutions.com.br</Text>
      <Text style={s.footerGold} render={({ pageNumber, totalPages }) => `Pág ${pageNumber}/${totalPages}`} />
    </View>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
interface Props {
  data: VeeluenDocument | any;
}

export function VeeluenPDFDocument({ data }: Props) {
  if (data?.service === "Energia Solar / Usina Fotovoltaica") {
    return <SolarPDFDocument data={data} />;
  }
  // Safe extraction of details (supports flat layout or nested SQLite details layout)
  const details = data?.details || {};
  const items = details.items ?? data?.items ?? [];
  const totalValue = items.reduce((sum: number, item: any) => sum + (item.total ?? 0), 0);

  const objective = details.objective ?? data?.objective ?? "";
  const scope = details.scope ?? data?.scope ?? "";
  const activities = details.activities ?? data?.activities ?? [];
  const deadline = details.deadline ?? data?.deadline ?? "";
  const validity = details.validity ?? data?.validity ?? "";
  const paymentTerms = details.paymentTerms ?? data?.paymentTerms ?? "";
  const observations = details.observations ?? data?.observations ?? "";

  const clientName = details.clientName ?? data?.clientName ?? data?.client ?? "Cliente";
  const clientContact = details.clientContact ?? data?.clientContact ?? "";
  const clientAddress = details.clientAddress ?? data?.clientAddress ?? "";
  const clientEmail = details.clientEmail ?? data?.clientEmail ?? "";
  const clientPhone = details.clientPhone ?? data?.clientPhone ?? "";
  const clientCnpj = details.clientCnpj ?? data?.clientCnpj ?? "";

  const title = data.title || "Documento";
  const type = data.type || "Proposta";
  const service = data.service || "Serviço";
  const date = data.date || "";
  const number = data.number || data.id || "";
  const companyName = data?.company || details?.company || "Veeluen Solutions";
  const isExcelencia = companyName.toLowerCase().includes("excel");
  const brandPrimary = isExcelencia ? "#0f3d2e" : C.navy;
  const brandAccent = isExcelencia ? "#10b981" : C.gold;

  return (
    <Document
      title={title}
      author={companyName}
      subject={type}
      creator={`${companyName} — Sistema de Propostas`}
    >
      {/* ═══════════════════════════════════════════════════════════
          PÁGINA 1 – CAPA
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.coverPage, { backgroundColor: brandPrimary }]}>
        <View style={[s.coverTopBar, { backgroundColor: brandAccent }]} />
        <View style={s.coverContent}>
          {isExcelencia ? (
            <View style={{ flexDirection: "column" }}>
              <Text style={{ fontSize: 18, color: C.white, fontFamily: "Helvetica-Bold", letterSpacing: 1.5 }}>
                EXCELÊNCIA AMBIENTAL
              </Text>
              <Text style={{ fontSize: 8, color: brandAccent, fontFamily: "Helvetica-Bold", letterSpacing: 2, marginTop: 3 }}>
                ENGENHARIA &amp; HIGIENE OCUPACIONAL
              </Text>
            </View>
          ) : (
            /* eslint-disable-next-line jsx-a11y/alt-text */
            <Image style={s.coverLogo} src="/logo.png" />
          )}

          <View>
            <View style={[s.coverBadge, { backgroundColor: brandAccent }]}>
              <Text style={s.coverBadgeText}>{type}</Text>
            </View>
            <Text style={s.coverTitle}>{title}</Text>
            <Text style={[s.coverSubtitle, isExcelencia ? { color: "#a7f3d0" } : {}]}>{service}</Text>
            <View style={[s.coverDivider, { backgroundColor: brandAccent }]} />

            <View style={[s.coverClientBox, { borderLeftColor: brandAccent }]}>
              <Text style={s.coverClientLabel}>Preparado para</Text>
              <Text style={s.coverClientName}>{clientName}</Text>
              {clientContact && (
                <Text style={s.coverClientDetail}>Att.: {clientContact}</Text>
              )}
              {clientCnpj && (
                <Text style={s.coverClientDetail}>CNPJ: {clientCnpj}</Text>
              )}
              {clientAddress && (
                <Text style={s.coverClientDetail}>{clientAddress}</Text>
              )}
            </View>

            <View style={s.coverMeta}>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Data</Text>
                <Text style={s.coverMetaValue}>{date}</Text>
              </View>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Documento</Text>
                <Text style={s.coverMetaValue}>Nº {number}</Text>
              </View>
              <View style={s.coverMetaItem}>
                <Text style={s.coverMetaLabel}>Validade</Text>
                <Text style={s.coverMetaValue}>{validity}</Text>
              </View>
            </View>
          </View>
        </View>
        <View style={s.coverBottomBar} />
      </Page>

      {/* ═══════════════════════════════════════════════════════════
          CONTEÚDO FLUIDO E QUEBRA AUTOMÁTICA
      ═══════════════════════════════════════════════════════════ */}
      <Page size="A4" style={[s.page, s.contentPage]} wrap>
        <PageHeader docNum={number} type={type} />
        
        <View style={s.body}>
          
          {/* SEÇÃO 1: SOBRE A EMPRESA */}
          <View style={{ marginBottom: 20 }} wrap={false}>
            <Text style={s.sectionSubtitle}>Sobre a empresa</Text>
            <Text style={s.sectionTitle}>Veeluen Solutions</Text>
            <View style={s.sectionUnderline} />

            <Text style={s.bodyText}>
              A <Text style={s.bold}>Veeluen Solutions</Text> é uma empresa especializada em soluções ambientais, energéticas e de conformidade regulatória, com atuação em todo o território nacional. Nosso portfólio abrange serviços de engenharia ambiental, gestão de efluentes (ETE), energia solar, gestão de resíduos sólidos, ESG, laudos técnicos (NR-13) e muito mais.
            </Text>
            <Text style={s.bodyText}>
              Contamos com uma equipe multidisciplinar de engenheiros, consultores e especialistas comprometidos com a entrega de resultados sustentáveis, dentro dos prazos acordados e em conformidade com a legislação vigente.
            </Text>

            <View style={s.calloutBox}>
              <Text style={s.calloutTitle}>Nossa Missão</Text>
              <Text style={s.calloutText}>
                Oferecer soluções técnicas e ambientais inovadoras que transformem desafios regulatórios e operacionais em oportunidades de eficiência, competitividade e sustentabilidade para nossos clientes.
              </Text>
            </View>
          </View>

          {/* SEÇÃO 2: OBJETIVO */}
          {objective && (
            <View style={{ marginBottom: 20 }} wrap={false}>
              <Text style={s.sectionSubtitle}>Finalidade do documento</Text>
              <Text style={s.sectionTitle}>Objetivo da Proposta</Text>
              <View style={s.sectionUnderline} />

              <Text style={s.bodyText}>
                O presente documento foi elaborado pela Veeluen Solutions com o objetivo de apresentar ao cliente <Text style={s.bold}>{clientName}</Text> uma proposta formal para a execução dos serviços de <Text style={s.bold}>{service}</Text>.
              </Text>

              <View style={s.calloutBox}>
                <Text style={s.calloutTitle}>Objetivo</Text>
                <Text style={s.calloutText}>{objective}</Text>
              </View>
            </View>
          )}

          {/* SEÇÃO 3: ESCOPO TÉCNICO */}
          {scope && (
            <View style={{ marginBottom: 20 }} wrap={false}>
              <Text style={s.sectionSubtitle}>Detalhamento dos serviços</Text>
              <Text style={s.sectionTitle}>Escopo Técnico</Text>
              <View style={s.sectionUnderline} />

              <Text style={s.bodyText}>{scope}</Text>

              {activities && activities.length > 0 && (
                <>
                  <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />
                  <Text style={[s.sectionSubtitle, { marginBottom: 10 }]}>Atividades inclusas</Text>
                  {activities.map((activity: string, i: number) => (
                    activity ? (
                      <View key={i} style={s.activityItem}>
                        <View style={s.activityBullet} />
                        <Text style={s.activityText}>{activity}</Text>
                      </View>
                    ) : null
                  ))}
                </>
              )}
            </View>
          )}

          {/* SEÇÃO 4: INVESTIMENTO */}
          {items && items.length > 0 && (
            <View style={{ marginBottom: 20 }} wrap={false}>
              <Text style={s.sectionSubtitle}>Composição de valores</Text>
              <Text style={s.sectionTitle}>Investimento</Text>
              <View style={s.sectionUnderline} />

              {/* Table */}
              <View style={s.tableWrapper}>
                {/* Table Header */}
                <View style={s.tableHeader}>
                  <Text style={[s.tableHeaderCell, s.colDesc]}>Descrição do Serviço</Text>
                  <Text style={[s.tableHeaderCell, s.colQty]}>Qtd</Text>
                  <Text style={[s.tableHeaderCell, s.colUnit]}>Un.</Text>
                  <Text style={[s.tableHeaderCell, s.colUnitVal]}>Valor Unit.</Text>
                  <Text style={[s.tableHeaderCell, s.colTotal]}>Total</Text>
                </View>

                {/* Table Rows */}
                {items.map((item: any, i: number) => (
                  <View key={i} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
                    <Text style={[s.tableCell, s.colDesc]}>{item?.description || '-'}</Text>
                    <Text style={[s.tableCell, s.colQty, { textAlign: "center" }]}>{item?.quantity || 0}</Text>
                    <Text style={[s.tableCell, s.colUnit, { textAlign: "center" }]}>{item?.unit || '-'}</Text>
                    <Text style={[s.tableCell, s.colUnitVal, { textAlign: "right" }]}>{formatCurrency(item?.unitValue || 0)}</Text>
                    <Text style={[s.tableCellBold, s.colTotal, { textAlign: "right" }]}>{formatCurrency(item?.total || 0)}</Text>
                  </View>
                ))}
              </View>

              {/* Total */}
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Valor Total do Investimento</Text>
                <Text style={s.totalValue}>{formatCurrency(totalValue)}</Text>
              </View>

              <Text style={[s.bodyText, { fontSize: 8, color: C.midGray, marginTop: 10 }]}>
                * Valores expressos em Reais (BRL). Os preços são válidos pelo prazo indicado nas condições comerciais.
              </Text>
            </View>
          )}

          {/* SEÇÃO 5: CONDIÇÕES COMERCIAIS */}
          <View style={{ marginBottom: 20 }} wrap={false}>
            <Text style={s.sectionSubtitle}>Termos e acordos</Text>
            <Text style={s.sectionTitle}>Condições Comerciais</Text>
            <View style={s.sectionUnderline} />

            <View style={s.infoGrid}>
              <View style={s.infoCard}>
                <Text style={s.infoCardLabel}>Prazo de Execução</Text>
                <Text style={s.infoCardValue}>{deadline || '-'}</Text>
              </View>
              <View style={s.infoCard}>
                <Text style={s.infoCardLabel}>Validade da Proposta</Text>
                <Text style={s.infoCardValue}>{validity || '-'}</Text>
              </View>
              <View style={[s.infoCard, { minWidth: "100%" }]}>
                <Text style={s.infoCardLabel}>Forma de Pagamento</Text>
                <Text style={s.infoCardValue}>{paymentTerms || '-'}</Text>
              </View>
            </View>

            {observations && (
              <>
                <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />
                <Text style={[s.sectionSubtitle, { marginBottom: 8 }]}>Observações</Text>
                <View style={s.calloutBox}>
                  <Text style={s.calloutText}>{observations}</Text>
                </View>
              </>
            )}

            <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />
            <Text style={[s.bodyText, { fontSize: 9 }]}>
              Esta proposta foi elaborada com base nas informações fornecidas pelo cliente e nas condições de mercado vigentes na data de emissão. Quaisquer alterações no escopo dos serviços poderão resultar em revisão dos valores apresentados.
            </Text>

            {/* Contact Box */}
            <View style={s.contactBox}>
              <Text style={s.contactTitle}>Entre em contato</Text>
              <View style={s.contactGrid}>
                <View style={s.contactItem}>
                  <Text style={s.contactLabel}>Empresa</Text>
                  <Text style={s.contactValue}>Veeluen Solutions</Text>
                </View>
                <View style={s.contactItem}>
                  <Text style={s.contactLabel}>E-mail</Text>
                  <Text style={s.contactValue}>contato@veeluensolutions.com.br</Text>
                </View>
                {clientPhone && (
                  <View style={s.contactItem}>
                    <Text style={s.contactLabel}>WhatsApp / Telefone</Text>
                    <Text style={s.contactValue}>{clientPhone}</Text>
                  </View>
                )}
                <View style={s.contactItem}>
                  <Text style={s.contactLabel}>Website</Text>
                  <Text style={s.contactValue}>www.veeluensolutions.com.br</Text>
                </View>
              </View>
            </View>
          </View>

        </View>

        <PageFooter />
      </Page>
    </Document>
  );
}
