const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(__dirname, '../../backend/database.sqlite');
console.log('Connecting to database at:', dbPath);
const db = new Database(dbPath);

try {
  // 1. Fetch all contacts
  const contacts = db.prepare('SELECT * FROM contacts').all();
  console.log(`Found ${contacts.length} contacts in database.`);
  
  // 2. Fetch all documents
  const documents = db.prepare('SELECT * FROM documents').all();
  console.log(`Found ${documents.length} documents in database.`);
  
  let fixedCount = 0;
  
  for (const doc of documents) {
    let parsedContent = null;
    try {
      parsedContent = JSON.parse(doc.content);
    } catch (e) {
      console.log(`Doc ${doc.id} "${doc.title}" has non-JSON content. Skipping.`);
      continue;
    }
    
    if (!parsedContent) continue;
    
    const clientName = parsedContent.client || parsedContent.clientName || '';
    if (!clientName) {
      console.log(`Doc ${doc.id} "${doc.title}" has no client name. Skipping.`);
      continue;
    }
    
    // Find contact by name
    const contact = contacts.find(c => c.name.toLowerCase() === clientName.toLowerCase()) ||
                    contacts.find(c => c.name.toLowerCase().includes(clientName.toLowerCase())) ||
                    contacts.find(c => clientName.toLowerCase().includes(c.name.toLowerCase()));
                    
    if (contact) {
      console.log(`Found matching contact for Doc ${doc.id} "${doc.title}": "${contact.name}" (ID: ${contact.id}, Owner: ${contact.client_id})`);
      
      // Update parsed content details
      if (!parsedContent.details) parsedContent.details = {};
      parsedContent.details.clientId = String(contact.id);
      parsedContent.details.clientName = contact.name;
      parsedContent.clientId = String(contact.id);
      parsedContent.client = contact.name;
      
      const newContent = JSON.stringify(parsedContent);
      
      // Update document record with correct content, client_id (owner), and status
      db.prepare('UPDATE documents SET content = ?, client_id = ? WHERE id = ?').run(
        newContent,
        contact.client_id,
        doc.id
      );
      
      fixedCount++;
    } else {
      console.log(`No contact found for Doc ${doc.id} "${doc.title}" (Client: "${clientName}")`);
    }
  }
  
  console.log(`Successfully fixed ${fixedCount} documents.`);
} catch (error) {
  console.error('Error running fix script:', error);
} finally {
  db.close();
}
