// Entrega o texto do agendamento ao caminho normal de envio (endereço, palavras
// proibidas, bolhas, histórico).
const r = $("Resultado do agendamento").first().json;
return [{ json: { output: String(r.output || "") }, pairedItem: { item: 0 } }];
