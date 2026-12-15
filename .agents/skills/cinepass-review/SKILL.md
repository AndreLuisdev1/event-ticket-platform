---
name: cinepass-review
description: Aplica automaticamente as revisões e validações do Cine.Pass a cada alteração de código.
---

# Revisão e validação

- **Ponytail** em todo trabalho de código. Leia a skill local e preserve os fluxos existentes.
- **Gstack Review** no início para identificar riscos e no final para revisar o diff. Use
  [o checklist de segurança local](reference/gstack-security.md) como referência para
  revisão defensiva de código. Confira especialmente autenticação, propriedade dos
  recursos, dependências e atomicidade em compras. Use apenas as partes de engenharia
  de [Review](https://github.com/garrytan/gstack/blob/a38060858a0e31d9151afeac2c00bbb890904cd0/review/checklist.md).
- **Impeccable** sempre que a interface mudar. Leia
  [a skill](https://github.com/pbakaus/impeccable/blob/41a6f566f600a2519f80bb26ae4c17b4ce04693e/.agents/skills/impeccable/SKILL.md).
  Use o detector quando disponível e confira a página em desktop, mobile e com teclado.
- **HyperFrames** para criar ou alterar composições animadas. Aplique
  [a skill](https://github.com/heygen-com/hyperframes/blob/14de1f082cca4bce82ea8a8da4a1077a6937767b/skills/hyperframes/SKILL.md).
  Confira o resultado no site e com movimento reduzido. Mantenha o HTML-fonte e os assets
  renderizados. A primeira composição fica em `frontend/motion/cinema`.
- Rode `npm run lint` e `npm run build` em `frontend`, os testes do backend contra um
  MySQL descartável e as auditorias de dependências indicadas em `.github/workflows/ci.yml`.
  Nunca rode os testes de integração no banco de produção.
