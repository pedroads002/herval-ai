// Nó "Perfil da clínica" (Code, uma vez para todos os itens), entre
// "Montar situação e detectar escolha" e "Escolheu horário oferecido?".
//
// O prompt da Helô não pode ter nada fixo de uma clínica (nome do médico,
// "ele"/"ela", política de cortesia). Este nó monta, só a partir do cadastro,
// os pedaços de texto que o prompt usa no lugar:
//   prof         "o Dr. Geronimo" / "a Dra. Fabiana" / "a clínica Aurora"
//   de_prof      "do Dr. Geronimo" / "da Dra. Fabiana" / "da clínica Aurora"
//   com_prof     "com o Dr. Geronimo" / "com a Dra. Fabiana"
//   com_proprio  "com o próprio Dr. Geronimo" / "com a própria Dra. Fabiana"
//   ele          "ele" / "ela"
//   de_clinica   "do" ou "da", para "consultora de relacionamento ___ {nome}"
//   gramatica    aviso de gênero (só quando o cadastro tem Dr./Dra.)
//   gratuita     a avaliação da clínica é de cortesia (cadastro: É gratuita = sim)
// Não grava nada e não chama nada. Se algo falhar, o fallback é neutro
// (a clínica, no feminino) e o atendimento segue.
// Escrito sem sintaxe nova para poder ser testado fora do n8n com o mesmo código.

function tituloDe(nome) {
  var t = String(nome == null ? "" : nome).trim();
  var m = /^(dra|doutora)\b\.?\s*(.*)$/i.exec(t);
  if (m) return { genero: "f", titulo: "Dra.", resto: m[2].trim() };
  m = /^(dr|doutor)\b\.?\s*(.*)$/i.exec(t);
  if (m) return { genero: "m", titulo: "Dr.", resto: m[2].trim() };
  return null;
}

function perfilDaClinica(ctx) {
  ctx = ctx || {};
  var nomeClinica = String(ctx.clinica_nome || "").trim();
  var nomeExibicao = String(ctx.clinica_nome_exibicao || "").trim();
  var gratuita = String(ctx.avaliacao_gratuita_texto || "").toLowerCase() === "sim";

  // A pessoa que atende: o nome de exibição (ex.: "Dr. Geronimo") quando tem
  // título; senão o nome cadastrado da clínica, reduzido a título + primeiro
  // nome (ex.: "Dr. Geronimo Silva" vira "Dr. Geronimo").
  var pessoa = null;
  var t = tituloDe(nomeExibicao);
  if (t) {
    pessoa = { genero: t.genero, nome: nomeExibicao };
  } else {
    t = tituloDe(nomeClinica);
    if (t && t.resto) {
      pessoa = { genero: t.genero, nome: t.titulo + " " + t.resto.split(/\s+/)[0] };
    }
  }

  var prof, de_prof, com_prof, com_proprio, ele, gramatica = "";
  if (pessoa) {
    var m = pessoa.genero === "m";
    var o = m ? "o" : "a";
    var de = m ? "do" : "da";
    prof = o + " " + pessoa.nome;
    de_prof = de + " " + pessoa.nome;
    com_prof = "com " + o + " " + pessoa.nome;
    com_proprio = "com " + o + " " + (m ? "próprio" : "própria") + " " + pessoa.nome;
    ele = m ? "ele" : "ela";
    gramatica = m
      ? 'Atenção (gramática): ' + prof + ' é uma pessoa, um médico (masculino), e não um local. Refira-se a ele sempre no masculino e como pessoa: "o ' + pessoa.nome + '", "do ' + pessoa.nome + '", "com o ' + pessoa.nome + '", "no consultório do ' + pessoa.nome + '". Nunca escreva "a ' + pessoa.nome + '", "da ' + pessoa.nome + '" nem "na ' + pessoa.nome + '".\n'
      : 'Atenção (gramática): ' + prof + ' é uma pessoa, uma médica (feminino), e não um local. Refira-se a ela sempre no feminino e como pessoa: "a ' + pessoa.nome + '", "da ' + pessoa.nome + '", "com a ' + pessoa.nome + '", "no consultório da ' + pessoa.nome + '". Nunca escreva "o ' + pessoa.nome + '", "do ' + pessoa.nome + '" nem "no ' + pessoa.nome + '".\n';
  } else {
    var nome = nomeExibicao || nomeClinica || "clínica";
    var nomeComClinica = /^cl[ií]nica\b/i.test(nome) ? nome : "clínica " + nome;
    prof = "a " + nomeComClinica;
    de_prof = "da " + nomeComClinica;
    com_prof = "com a " + nomeComClinica;
    com_proprio = "com a equipe da " + nomeComClinica;
    ele = "ela";
  }

  // "consultora de relacionamento do|da {nome da clínica}": o artigo segue o
  // gênero do título do próprio nome cadastrado (Dr. = do; o resto = da).
  var tc = tituloDe(nomeClinica);
  var de_clinica = tc && tc.genero === "m" ? "do" : "da";

  return {
    prof: prof,
    de_prof: de_prof,
    com_prof: com_prof,
    com_proprio: com_proprio,
    ele: ele,
    de_clinica: de_clinica,
    gramatica: gramatica,
    gratuita: gratuita
  };
}

// --- n8n ---
if (typeof $input !== "undefined") {
  var ctxN8n = {};
  try { ctxN8n = $("Contexto e Travas").first().json || {}; } catch (e) { ctxN8n = {}; }
  var perfilN8n;
  try { perfilN8n = perfilDaClinica(ctxN8n); } catch (e) { perfilN8n = perfilDaClinica({}); }
  return $input.all().map(function (item) {
    return { json: Object.assign({}, item.json, { perfil: perfilN8n }), pairedItem: item.pairedItem };
  });
}
if (typeof module !== "undefined") module.exports = { perfilDaClinica: perfilDaClinica };
