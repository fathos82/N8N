// Why Code: modo só mapa (deep = false): não consulta a conta nem chama modelo; o Validate Output
// e o Map Summary montam a saída com os requisitos do mapa.
const cat = $('Mapping').first().json.category;
return [{ json: { text: JSON.stringify({ item_key: cat === 'other' ? null : cat, found: cat !== 'other', field: null,
  diagnosis: null, checked: [], next_steps: [], leads: [], hypothesis: false, possible_bug: null, ask_user: null, scope_denied: false }) } }];
