// Prova que a conferência de endereço generalizada (lê o endereço cadastrado)
// se comporta como a antiga (rua do Dr. Geronimo escrita no código) na clínica
// 39, e que as outras clínicas não dependem de nada fixo.
// Uso: node testes/test_conferir_endereco.js [caminho do código antigo]
const fs = require("fs");
const path = require("path");
const novo = fs.readFileSync(path.join(__dirname, "..", "conferir-endereco.js"), "utf8");
const antigoPath = process.argv[2];
const antigo = antigoPath && fs.existsSync(antigoPath) ? fs.readFileSync(antigoPath, "utf8") : null;

function rodar(codigo, ctx, textos) {
  const dollar = () => ({ first: () => ({ json: ctx }) });
  const itens = textos.map((t) => ({ json: { output: t }, pairedItem: 0 }));
  const f = new Function("$", "$input", "return (function(){" + codigo + "})()");
  return f(dollar, { all: () => itens }).map((i) => i.json.output);
}
const END39 = "Rua Mediterrâneo, 290, Edifício Mediterrâneo - Sala 111 - 11º andar, Jardim do Mar - São Bernardo do Campo";
const c39 = { endereco: END39, avaliacao_gratuita_texto: "sim" };
const casos39 = [
  "A clínica fica na Rua Mediterrâneo, 290, Jardim do Mar - São Bernardo do Campo.",
  "Fica na Rua Mediterrâneo, 290, Edifício Mediterrâneo, sala 111, 11º andar, Jardim do Mar. Te espero lá!",
  "Estamos na Rua Mediterrâneo, 290.",
  "Estamos em Rua Mediterrâneo 290 - Sala 111",
  "Pode vir ao Edifício Mediterrâneo, 290, 11º andar, Jardim do Mar - São Bernardo do Campo - SP, 09750-300",
  "Fica no " + END39 + ", combinado?",
  "Fica no Edifício Mediterrâneo, na sala 111.",
  "Qual o melhor dia para você?",
  "Rua Mediterrâneo, 290 - Sala 111 - 11º andar, Jardim do Mar, São Bernardo do Campo - SP, 09720-100. Qual encaixa melhor?",
  "Anota aí: R. Mediterrâneo 290 Jardim do Mar",
  "SILENCIO_TOTAL"
];
let falhas = 0;
function ok(cond, msg) { if (!cond) { falhas++; console.log("FALHOU:", msg); } }

const sN = rodar(novo, c39, casos39);
if (antigo) {
  const sA = rodar(antigo, c39, casos39);
  casos39.forEach((t, i) => {
    if (sA[i] !== sN[i]) console.log("DIFERE [" + i + "]\n  antigo: " + sA[i] + "\n  novo:   " + sN[i]);
    ok(sA[i] === sN[i], "caso " + i + " difere do código antigo");
  });
} else {
  console.log("(sem código antigo para comparar; só checagens diretas)");
}
// Endereço completo no lugar do trecho curto
ok(sN[0] === "A clínica fica na " + END39 + ".", "caso 0: " + sN[0]);
ok(sN[2] === "Estamos na " + END39 + ".", "caso 2: " + sN[2]);
ok(sN[5] === casos39[5], "endereço já completo não muda");
ok(sN[7] === casos39[7], "texto sem rua não muda");
ok(sN[10] === "SILENCIO_TOTAL", "silêncio passa direto");

// Outras clínicas: nada de Mediterrâneo, e o endereço delas é que entra.
const c28 = { endereco: "SHVP Rua 03, Arena Shopping, Sala 101, Vicente Pires - 72.007-770", avaliacao_gratuita_texto: null };
const r28 = rodar(novo, c28, ["Fica na SHVP Rua 03, Arena Shopping. Te espero!", "Fica na Rua Mediterrâneo, 290.", "Qual o melhor dia?"]);
ok(r28[0] === "Fica na " + c28.endereco + ". Te espero!", "clínica 28 troca pelo endereço dela: " + r28[0]);
ok(r28[1] === "Fica na Rua Mediterrâneo, 290.", "clínica 28 não mexe em rua que não é a dela");
ok(r28[2] === "Qual o melhor dia?", "sem rua não muda");
const c18 = { endereco: "chácara 129A rua 12A lote 31 apartamento 105", avaliacao_gratuita_texto: "não" };
const r18 = rodar(novo, c18, ["Fica na chácara 129A rua 12A lote 31 apartamento 105, certo?", "Te espero lá."]);
ok(r18[0] === "Fica na chácara 129A rua 12A lote 31 apartamento 105, certo?", "clínica 18: endereço de uma parte só fica como está");
const rSem = rodar(novo, { endereco: "", avaliacao_gratuita_texto: "sim" }, ["Fica na Rua Mediterrâneo, 290."]);
ok(rSem[0] === "Fica na Rua Mediterrâneo, 290.", "sem endereço cadastrado não mexe");

// Trava de palavras: "cortesia" só para avaliação cadastrada como cortesia.
const textoGrat = "A avaliação é gratuita, Ana. Quer que eu veja um horário?";
const rG = rodar(novo, c39, [textoGrat])[0];
ok(/uma cortesia/.test(rG) && !/gratuit/i.test(rG), "39 troca por cortesia: " + rG);
const rP = rodar(novo, c18, [textoGrat])[0];
ok(!/gratuit|cortesia/i.test(rP) && /horário/.test(rP), "clínica que cobra: sem 'gratuita' e sem 'cortesia': " + rP);
if (antigo) {
  const a = rodar(antigo, c39, [textoGrat, "Não custa nada e é sem compromisso, Ana.", "Se mudar de ideia, cancelamos sem custo. Qual horário?"]);
  const n = rodar(novo, c39, [textoGrat, "Não custa nada e é sem compromisso, Ana.", "Se mudar de ideia, cancelamos sem custo. Qual horário?"]);
  a.forEach((x, i) => ok(x === n[i], "trava igual ao antigo no caso " + i + ": " + x + " | " + n[i]));
}
console.log(falhas ? falhas + " FALHA(S)" : "TODOS OK");
process.exit(falhas ? 1 : 0);
