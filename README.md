# Limpa PDF

Site que remove dados pessoais (CPF, CNPJ, RG, nomes, telefones, e-mails, endereços, cartões...) de PDFs.

- **Extrair texto** sem os dados sensíveis, com marcadores como `[CPF_1]` e `[NOME_2]`.
- **Gerar um PDF limpo**: os dados são removidos de verdade do arquivo (não só cobertos), junto com metadados, anexos, comentários e formulários.

Tudo roda no navegador. O PDF nunca sai do computador de quem usa, e não há IA nem servidor.
A detecção usa formatos, dígitos verificadores e um dicionário de nomes (IBGE, via Brasil.io).
Quando a detecção não tem certeza, quem decide é a pessoa.

## Desenvolvimento

```bash
npm install
npm run dev        # servidor local
npm test           # testes unitários (Vitest)
npm run test:e2e   # testes no navegador (Playwright; na 1ª vez: npx playwright install chromium)
npm run check      # typecheck
npm run build      # site estático em dist/
npm run nomes      # regenera o dicionário de nomes (precisa de internet; só em desenvolvimento)
```

O conteúdo de `dist/` pode ser publicado em qualquer hospedagem estática.

## Limitações

- PDFs escaneados (só imagem) não são suportados; páginas assim são avisadas como "não verificadas".
- A detecção é por padrões: revise a lista antes de baixar.

## Licença

AGPL-3.0-or-later (exigência do [MuPDF](https://mupdf.com/)).
