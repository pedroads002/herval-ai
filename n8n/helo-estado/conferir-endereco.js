// Conferência do endereço antes do envio. Se a resposta da Helô cita a rua
// da clínica mas não traz o endereço completo do cadastro, o trecho é
// trocado pela linha inteira do cadastro (qualquer clínica: a rua, o número e
// os pedaços vêm do próprio endereço cadastrado). Não chama nenhum serviço externo.
const ctxClinica = $('Contexto e Travas').first().json;
const endereco = String(ctxClinica.endereco || '').trim();
// Só uma avaliação cadastrada como cortesia pode ser chamada de cortesia.
const avaliacaoECortesia = String(ctxClinica.avaliacao_gratuita_texto || '').toLowerCase() === 'sim';

// --- Regras do endereço, tiradas do endereço CADASTRADO de cada clínica ---
// Nada de rua ou bairro escrito aqui: "Rua X, 290, Edifício Y - Sala 1, Bairro
// - Cidade" vira (a) o nome da rua, que mostra que a Helô falou do endereço, e
// (b) a lista de pedaços do endereço (edifício, sala, andar, bairro, cidade,
// CEP) que ela costuma escrever em seguida e que o endereço completo substitui.
function dobrar(txt) {
  var mapa = { a: "[aàáâãä]", e: "[eèéêë]", i: "[iìíîï]", o: "[oòóôõö]", u: "[uùúûü]", c: "[cç]" };
  return String(txt).split("").map(function (ch) {
    var base = ch.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (mapa[base]) return mapa[base];
    if (/\s/.test(ch)) return "\\s+";
    return ch.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  }).join("");
}
function regrasDoEndereco(end) {
  var partes = String(end || "").split(/\s*[,;]\s*|\s+[-–—]\s+/).map(function (p) { return p.trim(); }).filter(Boolean);
  if (partes.length < 2) return null;
  var rua = partes[0].replace(/^(?:rua|r\.|avenida|av\.?|alameda|travessa|rodovia|estrada|pra[cç]a|largo)\s+/i, "").trim();
  if (rua.length < 4) return null;
  var numero = null;
  for (var i = 1; i < partes.length; i++) { if (/^\d{1,6}[A-Za-z]?$/.test(partes[i])) { numero = partes[i]; break; } }
  var inicio = "(?:(?:Rua|R\\.|Av\\.?|Avenida|Alameda|Travessa|Rodovia|Estrada|Pra[cç]a|Largo|Edif[ií]cio)\\s+)?" + dobrar(rua) +
    (numero ? ",?\\s*(?:n[º°.]?\\s*)?" + dobrar(numero) + "(?!\\d)" : "");
  var pedacos = partes.slice(1).filter(function (p) { return p !== numero; }).map(dobrar)
    .sort(function (a, b) { return b.length - a.length; });
  var extras = ["Edif[ií]cio\\s+[^\\s,.\\-—–/]+", "Sala\\s*\\d+", "\\d+\\s*[º°o]?\\s*andar"];
  var uf = "(?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)";
  var cauda = "(?:\\s*[\\-—–,/]\\s*" + uf + "\\b)?(?:,?\\s*\\d{2}\\.?\\d{3}-?\\d{3})?";
  var seq = "(?:[\\s,.\\-—–/]*(?:" + pedacos.concat(extras).join("|") + "))*";
  var prep = "(?:\\b(?:n[oa]|em)\\s+)?";
  return {
    rua: new RegExp(dobrar(rua), "i"),
    trecho: new RegExp(prep + inicio + seq + cauda, "i")
  };
}
const regras = endereco ? regrasDoEndereco(endereco) : null;

// --- Trava de palavras proibidas (auditoria crc-senior, item 9, 25/11/2026) ---
// Regra da operação: ao paciente nunca "gratuito", "grátis", "de graça",
// "sem custo", "não custa nada", "não paga", "sem compromisso" e variações.
// O termo é "cortesia". O prompt já proíbe, mas o modelo às vezes escapa; aqui
// a troca é feita no texto antes de sair, sem depender dele. A frase que
// oferece cancelamento ("se mudar de ideia, cancelamos sem custo") sai inteira,
// porque oferecer escapatória também é proibido. Escrito sem sintaxe nova
// (var, function) para poder ser testado fora do n8n com o mesmo código.
var PALAVRA_PROIBIDA = /gratuit|gr[aá]tis|de[ \t]+gra[cç]a|sem[ \t]+(nenhum[ \t]+)?(custo|compromisso)|n[aã]o[ \t]+custa[ \t]+nada|n[aã]o[ \t]+paga|nada[ \t]+a[ \t]+pagar|sem[ \t]+pagar|sem[ \t]+nenhum[ \t]+valor|n[aã]o[ \t]+(tem|h[aá])[ \t]+(nenhum[ \t]+)?custo/i;

// Pedaço de frase: tudo menos fim de frase, aceitando "Dr." e "Sra." no meio.
var PEDACO = "(?:\\b(?:Dr|Dra|Sr|Sra)\\.|[^.!?\\n])*";

function trocarPalavrasProibidas(texto) {
  if (!PALAVRA_PROIBIDA.test(texto)) return { texto: texto, trocas: [] };
  var trocas = [];
  var t = texto;

  function trocar(re, novo) {
    t = t.replace(re, function () {
      var achado = arguments[0];
      var r = typeof novo === "function" ? novo.apply(null, arguments) : novo;
      trocas.push(achado.replace(/^[ \t,]+|[ \t]+$/g, ""));
      return r;
    });
  }
  function comMaiuscula(achado, novo) {
    var c = achado.charAt(0);
    return c !== c.toLowerCase() ? novo.charAt(0).toUpperCase() + novo.slice(1) : novo;
  }

  // 1. Frase que oferece cancelamento sai inteira.
  trocar(new RegExp(PEDACO + "(?:cancel[a-z]*[ \\t]+sem[ \\t]+custo|se[ \\t]+mudar(?:em)?[ \\t]+de[ \\t]+ideia)" + PEDACO + "[.!?]?[ \\t]*", "gi"), "");
  // 2. Complementos que só repetem a ideia saem.
  trocar(/,?[ \t]*(?:e[ \t]+)?sem[ \t]+(?:nenhum[ \t]+)?compromisso/gi, "");
  trocar(/,?[ \t]*sem[ \t]+nenhum[ \t]+valor[ \t]+a[ \t]+pagar/gi, "");
  trocar(/,[ \t]*ent[aã]o[ \t]+n[aã]o[ \t]+h[aá][ \t]+(?:nenhum[ \t]+)?custo[^.!?\n]*/gi, "");
  // 3 e 4: trocar por "cortesia" só vale se a avaliação desta clínica é
  // cadastrada como cortesia (gratuita = sim). Senão, "cortesia" seria mentira
  // e o trecho sai na etapa 5, junto com a frase inteira.
  if (avaliacaoECortesia) {
  // 3. "é (presencial e) gratuita (e presencial)" vira "é (presencial e é) uma cortesia".
  trocar(/(é|É)[ \t]+(presencial[ \t]+e[ \t]+)?gratuit[ao]s?([ \t]+e[ \t]+presencial)?/g, function (m, e, antes, depois) {
    return e + (antes || depois ? " presencial e é uma cortesia" : " uma cortesia");
  });
  trocar(/(é|É)[ \t]+(?:sem[ \t]+custo|gr[aá]tis|de[ \t]+gra[cç]a)/g, function (m, e) {
    return e + " uma cortesia";
  });
  trocar(/n[aã]o[ \t]+custa[ \t]+nada|n[aã]o[ \t]+(?:tem|h[aá])[ \t]+(?:nenhum[ \t]+)?custo/gi, function (m) {
    return comMaiuscula(m, "é uma cortesia");
  });
  // 4. O que sobrar como adjetivo vira "de cortesia".
  trocar(/gratuitamente/gi, function (m) { return comMaiuscula(m, "como cortesia"); });
  trocar(/gratuit[ao]s?|gr[aá]tis|de[ \t]+gra[cç]a|sem[ \t]+custo/gi, function (m) {
    return comMaiuscula(m, "de cortesia");
  });
  }
  // 5. Variação que nenhuma regra acima cobre: a frase sai.
  var limite = 5;
  while (PALAVRA_PROIBIDA.test(t) && limite-- > 0) {
    var re = new RegExp(PEDACO + "(?:" + PALAVRA_PROIBIDA.source + ")" + PEDACO + "[.!?]?[ \\t]*", "i");
    var antes = t;
    trocar(re, "");
    if (t === antes) break;
  }

  // Arrumação: espaço duplo, espaço antes de pontuação, vírgula antes de ponto.
  t = t.replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.!?])/g, "$1")
    .replace(/,([.!?])/g, "$1")
    .replace(/^[ \t]+|[ \t]+$/gm, "");

  // Se a mensagem era uma frase só e ela saiu inteira, tira só o trecho da
  // oferta de cancelamento e troca a palavra. Se nem assim sobrar nada (a
  // mensagem era só a oferta), não vai nada: melhor que mandar a oferta.
  if (t.replace(/\s+/g, "") === "") {
    t = texto
      .replace(/,?[ \t]*(?:que[ \t]+)?cancel[a-z]*[ \t]+sem[ \t]+custo/gi, "")
      .replace(/,?[ \t]*se[ \t]+mudar(?:em)?[ \t]+de[ \t]+ideia,?/gi, "")
      .replace(/gratuit[ao]s?|gr[aá]tis|de[ \t]+gra[cç]a|sem[ \t]+custo/gi, avaliacaoECortesia ? "de cortesia" : "")
      .replace(/^[ \t]+|[ \t]+$/g, "");
    if (!/[a-zà-ú]{3}/i.test(t)) t = "";
  }
  return { texto: t, trocas: trocas };
}
// --- fim da trava ---

const conferidos = $input.all().map((item) => {
  const texto = String(item.json.output ?? '');
  if (!endereco || !regras || texto === 'SILENCIO_TOTAL') return item;
  if (!regras.rua.test(texto) || texto.includes(endereco)) return item;
  if (!regras.trecho.test(texto)) return item;

  const trocar = (m) => (/^(?:n[oa]|em)\s/i.test(m) ? 'na ' : '') + endereco;
  const novo = texto.replace(regras.trecho, trocar);
  return { json: { ...item.json, output: novo, endereco_corrigido: novo !== texto }, pairedItem: item.pairedItem };
});

return conferidos.map((item) => {
  const texto = String(item.json.output ?? '');
  if (texto === 'SILENCIO_TOTAL') return item;
  const r = trocarPalavrasProibidas(texto);
  if (r.trocas.length === 0) return item;
  return {
    json: { ...item.json, output: r.texto, palavras_trocadas: r.trocas, texto_antes_da_trava: texto },
    pairedItem: item.pairedItem,
  };
});
