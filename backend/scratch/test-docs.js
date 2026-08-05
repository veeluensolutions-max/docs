require('dotenv').config();
const db = require('../src/database/db');
const documentController = require('../src/controllers/document.controller');

async function test() {
  console.log('--- STARTING DOCS TEST (JSON LAYOUT & PLACEHOLDERS) ---');

  // Clean up any leftovers first
  await db('documents').where({ title: 'Proposta Comercial Teste' }).del();
  await db('contacts').where({ contact_id: 'test_contact_123' }).del();

  // 0. Create a mock contact for placeholder testing
  const [contactId] = await db('contacts').insert({
    client_id: 'test-client',
    contact_id: 'test_contact_123',
    name: 'Joao Cliente Teste',
    email: 'joao@cliente.com',
    phone: '11999999999',
    interest: 'Projeto Solar 5kWp',
    estimated_value: 25000.50,
    status: 'Novo'
  });
  console.log('✅ Contato de teste criado! ID:', contactId);

  // Define structured JSON document content
  const testJsonContent = {
    title: 'Proposta Comercial Teste',
    client: 'Joao Cliente Teste',
    value: 'R$ 25.000,50',
    status: 'Rascunho',
    service: 'Energia Solar',
    type: 'Proposta Técnica',
    details: {
      title: 'Proposta Comercial Teste',
      objective: 'Prezado {{nome_cliente}}, esta proposta visa a implantação de {{interesse}}.',
      scope: 'Execução completa do projeto comercial.',
      activities: ['Atividade de Engenharia', 'Instalação física'],
      deadline: '30 dias úteis',
      validity: '30 dias',
      paymentTerms: '50% de sinal e 50% na entrega',
      observations: 'Garantia de 12 meses inclusa.',
      items: [
        {
          description: 'Módulos Fotovoltaicos e Inversores',
          quantity: 1,
          unit: 'Lote',
          unitValue: 20000.00,
          total: 20000.00
        },
        {
          description: 'Mão de Obra de Engenharia e Instalação',
          quantity: 1,
          unit: 'Serv.',
          unitValue: 5000.50,
          total: 5000.50
        }
      ]
    }
  };

  // 1. Mock request and response for Create
  let createdDoc = null;
  const mockCreateReq = {
    clientId: 'test-client',
    body: {
      title: 'Proposta Comercial Teste',
      content: JSON.stringify(testJsonContent),
      is_template: false,
      status: 'Rascunho'
    }
  };

  const mockCreateRes = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      createdDoc = data;
      console.log('Documento criado (id, status, public_token):', { id: data.id, status: data.status, public_token: data.public_token });
      return this;
    }
  };

  await documentController.create(mockCreateReq, mockCreateRes);

  if (!createdDoc || !createdDoc.public_token) {
    console.error('❌ Falha ao criar documento ou gerar token público');
    process.exit(1);
  }
  console.log('✅ Documento criado com sucesso!');

  // 2. Mock request and response for Get Public
  let publicDoc = null;
  const mockGetPublicReq = {
    params: {
      token: createdDoc.public_token
    }
  };

  const mockGetPublicRes = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      publicDoc = data;
      console.log('Documento público recuperado.');
      return this;
    }
  };

  await documentController.getPublic(mockGetPublicReq, mockGetPublicRes);

  if (!publicDoc || publicDoc.title !== 'Proposta Comercial Teste') {
    console.error('❌ Falha ao buscar documento público');
    process.exit(1);
  }
  console.log('✅ Documento público recuperado com sucesso!');

  // 3. Mock request and response for Placeholder rendering (reads contactId and updates JSON fields)
  let renderedDoc = null;
  const mockRenderReq = {
    params: {
      token: createdDoc.public_token
    },
    query: {
      contactId: 'test_contact_123'
    }
  };

  const mockRenderRes = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      renderedDoc = data;
      return this;
    }
  };

  await documentController.renderPublic(mockRenderReq, mockRenderRes);

  let renderedJson = null;
  try {
    renderedJson = JSON.parse(renderedDoc.content);
    console.log('Documento Renderizado (JSON):', renderedJson);
  } catch (e) {
    console.error('❌ Conteúdo renderizado não é um JSON válido:', e.message);
    process.exit(1);
  }

  // Verify that placeholders inside the JSON details object were replaced recursively!
  const targetObjective = 'Prezado Joao Cliente Teste, esta proposta visa a implantação de Projeto Solar 5kWp.';
  if (!renderedJson || renderedJson.details.objective !== targetObjective) {
    console.error('❌ Falha na renderização de placeholders recursiva de JSON. Obtido:', renderedJson ? renderedJson.details.objective : 'null');
    process.exit(1);
  }
  console.log('✅ Renderização de placeholders recursiva no JSON verificada com sucesso!');

  // 4. Mock request and response for Sign Public
  let signResult = null;
  const mockSignReq = {
    params: {
      token: createdDoc.public_token
    },
    body: {
      name: 'João da Silva',
      email: 'joao@silva.com',
      document: '123.456.789-00'
    },
    ip: '192.168.1.5'
  };

  const mockSignRes = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      signResult = data;
      console.log('Resultado da assinatura:', data);
      return this;
    }
  };

  await documentController.signPublic(mockSignReq, mockSignRes);

  if (!signResult || !signResult.success || signResult.document.status !== 'Aceito') {
    console.error('❌ Falha ao assinar documento');
    process.exit(1);
  }
  console.log('✅ Documento assinado com sucesso!');

  // 5. Mock request and response for PDF generation (Public PDF with placeholders and signatures)
  let publicPdfBuffer = null;
  const mockPdfPublicReq = {
    params: {
      token: createdDoc.public_token
    },
    query: {
      contactId: 'test_contact_123'
    }
  };

  const mockPdfPublicRes = {
    headers: {},
    setHeader(key, val) {
      this.headers[key] = val;
    },
    send(buffer) {
      publicPdfBuffer = buffer;
      console.log('PDF público gerado com sucesso! Tamanho:', buffer.length, 'bytes');
    }
  };

  await documentController.pdfPublic(mockPdfPublicReq, mockPdfPublicRes);

  if (!publicPdfBuffer || publicPdfBuffer.length === 0) {
    console.error('❌ Falha ao gerar PDF público do documento');
    process.exit(1);
  }
  console.log('✅ PDF público com preenchimento de placeholders e assinatura gerado com sucesso!');

  // Clean up test document and contact
  await db('documents').where({ id: createdDoc.id }).del();
  await db('contacts').where({ id: contactId }).del();
  console.log('🧹 Banco limpo. Teste finalizado com sucesso!');
  process.exit(0);
}

test().catch(err => {
  console.error('❌ Erro no teste:', err);
  process.exit(1);
});
