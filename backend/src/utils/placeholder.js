function formatCurrency(val) {
  if (val === undefined || val === null || isNaN(val)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
}

function formatDate(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function replaceStringPlaceholders(str, contact = null) {
  if (typeof str !== 'string') return str;
  let rendered = str;
  const todayStr = formatDate(new Date());
  rendered = rendered.replace(/\{\{data_atual\}\}/gi, todayStr);
  rendered = rendered.replace(/\{\{current_date\}\}/gi, todayStr);

  if (contact) {
    rendered = rendered.replace(/\{\{nome_cliente\}\}/gi, contact.name || '');
    rendered = rendered.replace(/\{\{client_name\}\}/gi, contact.name || '');
    rendered = rendered.replace(/\{\{email\}\}/gi, contact.email || '');
    rendered = rendered.replace(/\{\{client_email\}\}/gi, contact.email || '');
    rendered = rendered.replace(/\{\{telefone\}\}/gi, contact.phone || '');
    rendered = rendered.replace(/\{\{client_phone\}\}/gi, contact.phone || '');
    
    const valStr = formatCurrency(contact.estimated_value);
    rendered = rendered.replace(/\{\{valor_estimado\}\}/gi, valStr);
    rendered = rendered.replace(/\{\{estimated_value\}\}/gi, valStr);
    
    rendered = rendered.replace(/\{\{interesse\}\}/gi, contact.interest || '');
    rendered = rendered.replace(/\{\{interest\}\}/gi, contact.interest || '');
  } else {
    rendered = rendered.replace(/\{\{nome_cliente\}\}/gi, '');
    rendered = rendered.replace(/\{\{client_name\}\}/gi, '');
    rendered = rendered.replace(/\{\{email\}\}/gi, '');
    rendered = rendered.replace(/\{\{client_email\}\}/gi, '');
    rendered = rendered.replace(/\{\{telefone\}\}/gi, '');
    rendered = rendered.replace(/\{\{client_phone\}\}/gi, '');
    rendered = rendered.replace(/\{\{valor_estimado\}\}/gi, '');
    rendered = rendered.replace(/\{\{estimated_value\}\}/gi, '');
    rendered = rendered.replace(/\{\{interesse\}\}/gi, '');
    rendered = rendered.replace(/\{\{interest\}\}/gi, '');
  }
  return rendered;
}

function recursiveReplace(obj, contact = null) {
  if (obj === null || obj === undefined) return obj;
  
  if (typeof obj === 'string') {
    return replaceStringPlaceholders(obj, contact);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => recursiveReplace(item, contact));
  }
  
  if (typeof obj === 'object') {
    const newObj = {};
    for (const key of Object.keys(obj)) {
      newObj[key] = recursiveReplace(obj[key], contact);
    }
    return newObj;
  }
  
  return obj;
}

function replacePlaceholders(content, contact = null) {
  if (!content) return '';
  
  if (typeof content === 'string') {
    try {
      const parsed = JSON.parse(content);
      const replacedObj = recursiveReplace(parsed, contact);
      return JSON.stringify(replacedObj);
    } catch (e) {
      // Not a JSON string, fallback to direct string replace
      return replaceStringPlaceholders(content, contact);
    }
  }
  
  return recursiveReplace(content, contact);
}

module.exports = { replacePlaceholders };
