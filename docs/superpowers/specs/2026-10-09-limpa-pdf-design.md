# Limpa PDF — Design

Data: 2026-10-09
Status: aprovado em conversa, aguardando revisão da spec escrita

## 1. Objetivo

Site público e gratuito que faz duas coisas com um PDF:

1. **Extrair o texto** sem os dados sensíveis (sensíveis substituídos por marcadores).
2. **Gerar uma cópia do PDF** com os dados sensíveis removidos de verdade.

Restrições definidas pelo usuário:

- Detecção 100% offline, sem IA: apenas formatos, padrões e dígitos verificadores.
- Quando houver dúvida se algo é sensível, o sistema monta uma lista e a pessoa decide.
- Público-alvo: qualquer pessoa na internet.

Critério de sucesso: a pessoa sobe um PDF de texto com dados pessoais brasileiros, revisa as dúvidas e recebe (a) um .txt sem nenhum dado marcado e (b) um PDF em que os dados marcados não existem mais no arquivo — nem visíveis, nem copiáveis, nem nos bytes.

## 2. Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Onde processa | 100% no navegador; nenhum servidor recebe arquivos | Público aberto: ninguém precisa confiar no operador; fora do papel de operador LGPD; hospedagem estática gratuita |
| PDF escaneado | Fora da v1. Detectado e recusado com aviso | OCR é lento, impreciso e pesado |
| Formato de extração | Texto corrido (.txt) com marcadores numerados | Simples, útil para colar em IA/e-mail |
| Nomes de pessoas | Dicionário offline (IBGE) + heurística de contexto. Contexto forte → automático; resto → lista de dúvidas | Nome não tem formato; o modelo "na dúvida, pergunta" cobre o resto |
| Motor de PDF | mupdf.js (WASM) | Redação real embutida + extração com posições numa biblioteca só |
| Licença | AGPL (código do site público) | Exigência do mupdf.js; reforça confiança |
| Stack | Vite + TypeScript + Svelte, MuPDF em Web Worker | Site estático, UI não trava |

## 3. Arquitetura

Site estático. Após o carregamento, **nenhuma requisição de rede**. Os assets (WASM do MuPDF ~10 MB, dicionário de nomes ~1–2 MB) são servidos pelo próprio site e cacheados.

### Unidades

| Unidade | Responsabilidade | Depende de |
|---|---|---|
| `src/pdf/` (Web Worker) | Abrir PDF (com senha), classificar páginas (texto / imagem / texto ilegível), extrair palavras com bounding boxes, aplicar redações, limpar metadados, rasterizar (modo paranoico) | mupdf.js |
| `src/detectores/` | Funções puras `detectar(texto) → Achado[]`, um arquivo por tipo | dicionário de nomes (só o de nome) |
| `src/classificador.ts` | Unir achados, resolver sobreposições, separar em `certo` e `duvida` | detectores |
| `src/decisoes.ts` | Estado das decisões por valor + marcações manuais | — |
| `src/saida/` | Gerar .txt com marcadores; pedir ao worker o PDF redigido; verificação pós-redação | decisoes, pdf |
| `src/ui/` | Upload, visualizador com destaques, lista de revisão, downloads | tudo acima |

### Tipos centrais

```ts
type TipoDado = 'CPF' | 'CNPJ' | 'RG' | 'CNH' | 'PIS' | 'TITULO_ELEITOR'
  | 'TELEFONE' | 'EMAIL' | 'CEP' | 'CARTAO' | 'PIX' | 'CONTA_BANCARIA'
  | 'DATA_NASCIMENTO' | 'NOME' | 'MANUAL';

interface Achado {
  tipo: TipoDado;
  valor: string;          // como aparece no texto
  valorNormalizado: string; // chave de agrupamento (ex.: CPF só dígitos)
  inicio: number;         // offset no texto normalizado
  fim: number;
  confianca: 'certo' | 'duvida';
  motivo: string;         // ex.: "dígito verificador inválido"
}
```

### Regra de confiança

- **Certo:** formato + dígito verificador conferem (CPF, CNPJ numérico e alfanumérico, PIS, cartão via Luhn; título de eleitor quando há "título/eleitor" por perto); e-mail; telefone com DDD; CEP precedido de "CEP"; CNH e RG precedidos da palavra ("CNH", "RG", "identidade"); data precedida de "nascimento"; nome com contexto forte ("Nome:", "Requerente:", "Sr./Sra.", ou seguido de ", brasileiro", "CPF", "portador(a)").
- **Dúvida:** formato bate mas verificador falha; RG no formato `00.000.000-0` sem contexto; agência/conta; telefone sem DDD; CEP formatado sem a palavra; demais datas; UUID sem "PIX/chave"; nome + sobrenome do dicionário sem contexto.
- **Descartado:** sequências triviais (`111.111.111-11`, `000...`); 11 dígitos sem máscara que não são CPF válido; um primeiro nome sozinho sem contexto (ruído demais: "Rosa", "Clara").
- **CNH** não tem verificador confiável publicado e colide com CPF (11 dígitos): só é detectada pelo contexto.

Quando dois achados se sobrepõem, vence o de maior confiança; empate → o mais longo.

### Normalização e mapeamento de posições

O texto extraído é normalizado (quebras de linha, hifenização e espaçamento colapsados) mantendo um mapa `offset normalizado → (página, palavra, caractere)`. Os detectores trabalham no texto normalizado; o mapa leva cada achado de volta aos retângulos na página. Isso cobre CPF partido entre linhas e texto espaçado ("1 2 3 . 4 5 6").

## 4. Fluxo

1. **Upload** (arrastar ou escolher). O worker abre o PDF.
   - Com senha → pede a senha.
   - Corrompido → mensagem, para.
   - Todas as páginas sem texto → "PDF escaneado, não suportado nesta versão", para.
   - Algumas páginas imagem ou texto ilegível → processa as demais e lista as páginas **não verificadas**.
   - Acima de ~100 MB ou ~500 páginas → aviso de lentidão, não bloqueia.
2. **Análise:** extração → normalização → detectores → classificador.
3. **Revisão** (duas colunas):
   - Esquerda: páginas renderizadas com destaques (vermelho = será apagado; amarelo = dúvida pendente).
   - Direita: lista agrupada por tipo. Dúvidas no topo, cada uma com valor, trecho de contexto e botões **Sensível / Não sensível**. A decisão vale para todas as ocorrências do mesmo `valorNormalizado`; o grupo pode ser expandido para decidir por ocorrência.
   - Campo "Marcar outro texto como sensível": a pessoa digita um termo e todas as ocorrências (sem diferenciar caixa e acento) viram achados `MANUAL` sensíveis. Mais simples e mais útil que selecionar com o mouse sobre a imagem da página.
   - Botões em massa por tipo ("todas as datas: sensíveis / nenhuma").
4. **Saída** (habilitada só sem dúvidas pendentes):
   - **Texto:** .txt e botão copiar. Cada valor sensível vira `[TIPO_n]`; o mesmo valor normalizado recebe sempre o mesmo número.
   - **PDF limpo:** anotações de redação do MuPDF sobre os retângulos marcados → aplicar redações (remove texto, imagens e vetores sob a área, desenha tarja preta). A área aplicada é a faixa central (40% da altura) da caixa dos caracteres: o MuPDF apaga todo glifo que encosta na área, e as caixas dos caracteres invadem as linhas vizinhas em texto com entrelinha apertada → limpar metadados (Info, XMP), anexos, anotações/comentários e campos de formulário → salvar com garbage collection completa (sem revisões incrementais antigas).
   - **Modo paranoico (opcional):** rasteriza cada página do PDF já redigido e monta um PDF só de imagens.
5. **Verificação pós-redação:** reabre o PDF gerado e busca cada valor que devia ter sumido no texto extraído (com e sem espaços) e nos bytes descomprimidos. Só entram na busca os valores de grupos com todas as ocorrências sensíveis (se a pessoa manteve uma, o valor aparece de propósito). Se algo sobreviveu, avisa e oferece o download como "nao-verificado".
6. **PDF com senha:** a pessoa digita a senha; o PDF limpo sai sem senha.

Nada é persistido. Fechar a aba descarta tudo.

## 5. Erros

| Situação | Comportamento |
|---|---|
| Navegador sem WASM/Worker | "Navegador não suportado" |
| Falha ao carregar MuPDF | Mensagem com opção de recarregar |
| Senha errada | Pede de novo |
| Página com texto ilegível (fonte sem ToUnicode; proporção alta de caracteres inválidos) | Tratada como não verificada |
| Exceção no worker durante redação | Mensagem; nenhum arquivo é oferecido |
| Verificação pós-redação encontra resíduo | Aviso com os valores; download só como "não verificado" |

## 6. Testes

- **Detectores (Vitest):** por tipo, casos válidos, inválidos, triviais e de borda (CPF com e sem pontuação, verificador errado → dúvida, telefone com/sem DDD e 9º dígito, e-mail com subdomínio, cartão Luhn).
- **Nomes:** corpus de frases com contexto forte, ambíguos e falsos positivos ("Rua Santos Dumont", "Rosa dos ventos").
- **Classificador:** sobreposição e agrupamento por valor normalizado.
- **Normalização:** CPF quebrado entre linhas e texto espaçado voltam ao retângulo certo.
- **Ponta a ponta (Playwright):** PDFs de teste gerados com dados falsos (CPFs válidos inventados) passam pelo fluxo completo; o PDF final não contém nenhum valor marcado (texto extraído e bytes crus); o .txt não contém nenhum valor marcado.
- **Privacidade (Playwright):** nenhuma requisição de rede após o carregamento inicial. O build injeta uma Content-Security-Policy (`connect-src 'self'`) que impede o navegador de falar com outras origens.

## 7. Fora da v1

OCR, extração estruturada (JSON/CSV), saída em Markdown, contas de usuário, servidor, memória de decisões entre sessões.
