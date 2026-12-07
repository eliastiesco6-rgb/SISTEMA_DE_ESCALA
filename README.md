# Escalas e Repertório de Louvor

App para montar as escalas do ministério de louvor da igreja, guardar o repertório com cifras e publicar a escala para os membros verem.

- **App publicado:** https://eliastiesco6-rgb.github.io/SISTEMA_DE_ESCALA/
- **Projeto Firebase:** escalas-igreja-e4f0f (plano Spark, região southamerica-east1)

## O que o app faz

- **Escala automática:** sorteia quem ministra na Harpa e na Oferta, com rodízio justo (quem ministrou menos no mês tem prioridade). A Harpa é só de cantores oficiais; convidados ministram no máximo 1 vez por mês, só na Oferta.
- **Repertório com cifras:** transposição de tom, capo, diagramas de acordes, rolagem automática e modo palco (tela cheia com a tela sempre acesa).
- **Escala pública:** repertório e escalas salvas ficam em coleções públicas, que qualquer visitante pode ler sem login. Só o líder (dono) edita.
- **Backup e restauração:** exporta todos os dados em JSON e importa de volta. A importação valida o arquivo antes de trocar qualquer coisa e baixa um backup de segurança dos dados atuais antes de substituir.

## Como usar

### Líder (dono)
1. Abra o app e entre na área do líder com o e-mail e a senha cadastrados no Firebase.
2. Cadastre a banda fixa, os cantores e os convidados.
3. Monte o repertório com as cifras.
4. Gere a escala automática (ou monte manualmente) e envie pelo WhatsApp.

### Visitante
Abra o link público do app. Dá pra ver a escala e o repertório, sem editar nada.

## Segurança

- Só o dono pode escrever no banco de dados. A regra do Firestore confere o UID do usuário logado, não o e-mail.
- As coleções públicas (`repertorio` e `historicoEscalas`) têm leitura aberta por desenho: são as cifras e escalas que os membros veem.
- As coleções privadas (`bandaFixa`, `cantores`, `convidados` e `cultos`) e a configuração (`sistema/configuracao`) só o dono lê e escreve.
- Os documentos antigos (`sistema/publico` e `sistema/dados_igreja`) foram mantidos como reserva da migração e marcados com `migradoParaColecoes: true`; o app não grava mais neles no uso normal.
- O cadastro de novas contas por e-mail fica aberto no console do Firebase (não há como desligar só o cadastro sem desligar o login). Mesmo que alguém crie uma conta, só consegue ler os dados públicos.

## Backup

- **Exportar:** na área do líder, toque em **Exportar Dados**. Baixa um arquivo `backup_escala_igreja_AAAA-MM-DD.json`.
- **Importar:** escolha um arquivo de backup. O app valida o arquivo, mostra um resumo do que vem nele e baixa um backup de segurança dos dados atuais antes de substituir. Backups antigos continuam aceitos; os novos são exportados na versão 30, com os mesmos campos.
- Guarde uma cópia do backup fora do celular/computador.

## Tecnologias

- HTML, Tailwind e Font Awesome via CDN
- JavaScript dividido por áreas, carregado nesta ordem: `dados.js` (estado e Firestore), `interface.js` (login, telas e backup), `escala.js` (escala automática, edição e histórico), `repertorio.js` (músicas e cifras), `pessoas.js` (banda, cantores e convidados) e `app.js` (modo palco, PWA e inicialização)
- Firebase 10.14.1 (Authentication por e-mail/senha + Firestore em coleções separadas)
- PWA: funciona instalado e offline; o `sw.js` está na versão `escala-v4` e guarda todos os scripts no cache. Ao publicar uma nova versão dos scripts, atualize também o `?v=` no `index.html` e a versão do `sw.js`.

## Histórico de mudanças

- **05/12/2026 — Passo 1:** backup do código e dos dados.
- **05/12/2026 — Passo 2:** regras do Firestore passaram a conferir o UID do dono (antes era o e-mail).
- **05/12/2026 — Passo 3:** importação segura — validação do arquivo, resumo antes de confirmar e backup automático dos dados atuais antes de substituir.
- **05/12/2026 — Passo 4:** este README.
- **05/12/2026 — Passo 5:** validações de cadastro — sem nome duplicado, sem BPM fora de 40 a 240 e sem data de culto no passado.
- **05/12/2026 — Passo 6:** Firebase atualizado de 10.8.0 para 10.14.1 e JavaScript dividido em `app.js` (o `index.html` caiu de 2.528 para 828 linhas); `sw.js` v2 com `app.js` no cache offline.
- **05/12/2026 — Passo 7:** revisão final — nota 8,0/10 (era 7,0/10).
- **07/12/2026 — Passo 8:** regras do Firestore liberando as novas coleções públicas e privadas, mantendo os documentos antigos durante a migração.
- **07/12/2026 — Passo 9:** dados migrados do documento único com listas para coleções separadas (`repertorio`, `historicoEscalas`, `bandaFixa`, `cantores`, `convidados` e `cultos`), com configuração em `sistema/configuracao` e documentos antigos preservados como reserva.
- **07/12/2026 — Passo 10:** JavaScript dividido por áreas em `dados.js`, `interface.js`, `escala.js`, `repertorio.js`, `pessoas.js` e `app.js`; cache offline atualizado para `escala-v4`.
- **07/12/2026 — Passo 11:** README atualizado e revisão da estrutura — nota 8,6/10.

## O que falta

- Completar os dados reais e testar o fluxo inteiro: hoje há 2 itens de banda fixa, 3 cantores e 1 culto no painel; repertório, histórico e convidados ainda estão vazios.
- O cadastro por e-mail continua aberto no console (não há como desligar só o cadastro sem desligar o login).
- Backup automático na nuvem só existe no plano pago do Firebase; o backup atual é manual.
- As regras do Firestore controlam quem lê e escreve, mas ainda não validam campo a campo; as validações principais ficam no app.
- Depois de um período de uso com backup confirmado, avaliar a remoção dos documentos antigos mantidos como reserva.
