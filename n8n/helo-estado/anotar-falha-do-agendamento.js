// A criação direta não respondeu. A Helô segue a conversa, mas sabendo disso.
const base = $("Montar situação e detectar escolha").first().json;
const rot = (base.escolha && base.escolha.rotulo) || "o horário escolhido";
const nota = "ATENÇÃO: a pessoa acabou de escolher " + rot + ", mas o registro na agenda NÃO foi concluído agora e NADA foi confirmado a ela. Não diga que está marcado nem repita a pergunta de confirmação. Chame a ferramenta de agenda (operação criar) UMA vez para esse horário; se voltar erro de novo, siga a conversa normalmente, sem prometer nada e sem citar falha.";
return [{ json: { ...base, estado_texto: nota + "\n\n" + base.estado_texto, falha_direta: true }, pairedItem: { item: 0 } }];
