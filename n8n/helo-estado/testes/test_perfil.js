// Perfil da clínica + prompt sem nada fixo + guarda lendo o endereço cadastrado.
const fs = require("fs");
const path = require("path");
const { perfilDaClinica } = require("../perfil-da-clinica.js");
const { renderizar, CLINICAS } = require("./render_prompt.js");
const { run } = require("./harness");
let falhas = 0;
function ok(c, m) { if (!c) { falhas++; console.log("FALHOU:", m); } }

// 1) Perfis
const p39 = perfilDaClinica(CLINICAS[39]);
ok(p39.prof === "o Dr. Geronimo" && p39.de_prof === "do Dr. Geronimo" && p39.com_prof === "com o Dr. Geronimo", "39 nomes");
ok(p39.com_proprio === "com o próprio Dr. Geronimo" && p39.ele === "ele" && p39.de_clinica === "do" && p39.gratuita === true, "39 resto");
const p28 = perfilDaClinica(CLINICAS[28]);
ok(p28.prof === "a Dra. Teste" && p28.ele === "ela" && p28.com_proprio === "com a própria Dra. Teste" && p28.gratuita === false, "28 " + JSON.stringify(p28));
const p18 = perfilDaClinica(CLINICAS[18]);
ok(p18.prof === "o Dr. Teste" && p18.de_clinica === "da" && p18.gratuita === false, "18");
const inst = perfilDaClinica({ clinica_nome: "Clínica Aurora", avaliacao_gratuita_texto: "sim" });
ok(inst.prof === "a Clínica Aurora" && inst.de_prof === "da Clínica Aurora" && inst.ele === "ela" && inst.gramatica === "", "institucional " + JSON.stringify(inst));
const vazio = perfilDaClinica(null);
ok(typeof vazio.prof === "string" && vazio.gratuita === false, "sem dados não quebra");

// 2) Prompt renderizado
const prompt = fs.readFileSync(path.join(__dirname, "..", "prompt-supervisor.txt"), "utf8");
for (const id of [39, 18, 28]) {
  const r = renderizar(prompt, CLINICAS[id]);
  ok(!/\{\{|\}\}/.test(r), id + ": sobrou expressão sem avaliar");
  ok(!/undefined|\[object/.test(r), id + ": undefined no texto");
  if (id !== 39) ok(!/geronimo|mediterr/i.test(r), id + ": ainda cita o Dr. Geronimo");
}
ok(/Sou a Helô, da equipe do Dr\. Geronimo/.test(renderizar(prompt, CLINICAS[39])), "39 mantém o texto");
ok(/liberou poucas vagas de avaliação como cortesia/.test(renderizar(prompt, CLINICAS[39])), "39 mantém a cortesia");
ok(!/NUNCA diga um valor para a consulta de avaliação/.test(renderizar(prompt, CLINICAS[18])), "18 sem a regra de não dizer valor");
ok(/Sobre o valor da avaliação, siga só/.test(renderizar(prompt, CLINICAS[28])), "28 usa o cadastro");
// Prompt guardado no repositório: nada de nome de clínica escrito nele.
ok(!/geronimo/i.test(prompt), "prompt-supervisor.txt ainda cita o Dr. Geronimo");

// 3) Guarda: "endereço enviado" pela rua cadastrada
function guarda(endereco, texto) {
  const nodes = {
    "Montar situação e detectar escolha": { livres: [], oferecidos_validos: [], agenda_ok: true, tem_ativo: false, lead_id: 1 },
    "Ler estado da conversa": { acoes: {}, ultimas_ia: [] },
    "Contexto e Travas": { endereco }
  };
  const r = run("../guarda-de-horarios-e-ficha.js", "2026-12-02T12:00:00-03:00", nodes, { output: texto })[0].json;
  return JSON.parse(r.estado_novo.acoes);
}
ok(!!guarda(CLINICAS[39].endereco, "Fica na rua Mediterraneo, 290. Te espero!").endereco_enviado, "39: citou a rua");
ok(!guarda(CLINICAS[39].endereco, "Qual o melhor dia para você?").endereco_enviado, "39: não citou");
ok(!!guarda(CLINICAS[28].endereco, "Estamos na SHVP Rua 03, Arena Shopping.").endereco_enviado, "28: citou a rua dela");
ok(!guarda(CLINICAS[28].endereco, "Fica na Rua Mediterrâneo, 290.").endereco_enviado, "28: rua do outro não conta");
ok(!!guarda(CLINICAS[28].endereco, "Veja no mapa: https://maps.app.goo.gl/abc").endereco_enviado, "link do mapa conta");
ok(!guarda("", "Fica na Rua Mediterrâneo, 290.").endereco_enviado, "sem endereço cadastrado não marca");

console.log(falhas ? falhas + " FALHA(S)" : "TODOS OK");
process.exit(falhas ? 1 : 0);
