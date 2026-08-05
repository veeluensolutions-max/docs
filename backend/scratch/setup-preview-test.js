require('dotenv').config();
const db = require('../src/database/db');

async function main() {
  console.log('--- SETUP PREVIEW TEST DATA ---');

  // Clean up existing test items
  await db('documents').where({ title: 'Proposta Comercial Veeluen Solar' }).del();
  await db('contacts').where({ contact_id: 'test_contact_preview' }).del();

  // 1. Create a mock contact
  const [id] = await db('contacts').insert({
    client_id: 'test-client',
    contact_id: 'test_contact_preview',
    name: 'Roberto Souza',
    email: 'roberto.souza@empresa.com.br',
    phone: '11988887777',
    interest: 'Sistema Solar Fotovoltaico 10kWp',
    estimated_value: 45000.00,
    status: 'Novo'
  });

  const contact = await db('contacts').where({ id }).first();
  console.log('✅ Contact created:', contact);

  // 2. Define structured JSON content with placeholders
  const testJsonContent = {
    title: 'Proposta Comercial Veeluen Solar',
    client: 'Roberto Souza',
    value: 'R$ 45.000,00',
    status: 'Rascunho',
    service: 'Energia Solar',
    type: 'Proposta Técnica',
    details: {
      title: 'Proposta Comercial Veeluen Solar',
      clientName: 'Roberto Souza',
      clientContact: 'Roberto Souza (Diretor de Operações)',
      clientCnpj: '12.345.678/0001-99',
      clientAddress: 'Av. Paulista, 1000 - São Paulo/SP',
      clientPhone: '11988887777',
      objective: 'Prezado {{nome_cliente}}, esta proposta visa a implantação de {{interesse}} na sua empresa, com o objetivo de reduzir em até 95% o custo de energia elétrica mensal.',
      scope: 'Dimensionamento, homologação na concessionária local, fornecimento de materiais e instalação completa do sistema fotovoltaico.',
      activities: [
        'Análise de viabilidade técnica e sombreamento',
        'Projeto de engenharia e aprovação na concessionária',
        'Fornecimento de módulos fotovoltaicos Tier 1 e inversor string',
        'Montagem da estrutura de fixação em telhado metálico',
        'Comissionamento, testes de isolamento e ativação'
      ],
      deadline: '45 dias úteis a partir da aprovação da concessionária',
      validity: '15 dias corridos',
      paymentTerms: '40% na aprovação do projeto, 40% na entrega dos equipamentos, 20% na homologação final.',
      observations: 'Todos os equipamentos possuem garantia de fábrica (módulos 25 anos, inversor 10 anos). Mão de obra com garantia de instalação de 1 ano.',
      items: [
        {
          description: 'Módulos Fotovoltaicos e Inversor 10kWp',
          quantity: 1,
          unit: 'Lote',
          unitValue: 35000.00,
          total: 35000.00
        },
        {
          description: 'Estruturas de fixação e cabeamento solar',
          quantity: 1,
          unit: 'Lote',
          unitValue: 5000.00,
          total: 5000.00
        },
        {
          description: 'Serviço de Instalação e Homologação',
          quantity: 1,
          unit: 'Serv.',
          unitValue: 5000.00,
          total: 5000.00
        }
      ]
    }
  };

  // 3. Create document record
  // Generates public token automatically if uuid is handled in controller, or we generate one here
  const crypto = require('crypto');
  const publicToken = crypto.randomUUID();

  const [docId] = await db('documents').insert({
    title: 'Proposta Comercial Veeluen Solar',
    content: JSON.stringify(testJsonContent),
    client_id: 'test-client',
    status: 'Rascunho',
    is_template: 0,
    public_token: publicToken
  });

  const doc = await db('documents').where({ id: docId }).first();
  console.log('✅ Document created in DB with ID:', docId);
  console.log('\n----------------------------------------');
  console.log('👉 TEST URL TO PREVIEW & SIGN:');
  console.log(`http://localhost:3000/preview/${publicToken}?contactId=test_contact_preview`);
  console.log('----------------------------------------\n');
  
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
