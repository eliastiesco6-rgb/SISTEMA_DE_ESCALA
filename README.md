# Escalas e Repertório de Louvor

App para montar as escalas do ministério de louvor da igreja, guardar o repertório com cifras e publicar a escala para os membros verem.

- **App publicado:** https://eliastiesco6-rgb.github.io/SISTEMA_DE_ESCALA/
- **Projeto Firebase:** escalas-igreja-e4f0f (plano Spark, região southamerica-east1)

## O que o app faz

- **Escala automática:** sorteia quem ministra na Harpa e na Oferta, com rodízio justo (quem ministrou menos no mês tem prioridade). A Harpa é só de cantores oficiais; convidados ministram no máximo 1 vez por mês, só na Oferta.
- **Repertório com cifras:** transposição de tom, capo, diagramas de acordes, rolagem automática e modo palco (tela cheia com a tela sempre acesa).
- **Escala pública:** o documento público pode ser lido por qualquer visitante, sem login. Só o líder (dono) edita.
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
- O documento público (`sistema/publico`) tem leitura aberta por desenho: é a escala que os membros veem.
- Os dados privados (`sistema/dados_igreja`) só o dono lê e escreve.
- O cadastro de novas contas por e-mail fica aberto no console do Firebase (não há como desligar só o cadastro sem desligar o login). Mesmo que alguém crie uma conta, só consegue ler o documento público.

## Backup

- **Exportar:** na área do líder, toque em **Exportar Dados**. Baixa um arquivo `backup_escala_igreja_AAAA-MM-DD.json`.
- **Importar:** escolha um arquivo de backup. O app valida o arquivo, mostra um resumo do que vem nele e baixa um backup de segurança dos dados atuais antes de substituir.
- Guarde uma cópia do backup fora do celular/computador.

## Tecnologias

- HTML + JavaScript em um único arquivo (`index.html`), Tailwind e Font Awesome via CDN
- Firebase 10.8.0 (Authentication por e-mail/senha + Firestore)
- PWA: funciona instalado e offline (o cache é atualizado em segundo plano)

## Histórico de mudanças

- **05/12/2026 — Passo 1:** backup do código e dos dados.
- **05/12/2026 — Passo 2:** regras do Firestore passaram a conferir o UID do dono (antes era o e-mail).
- **05/12/2026 — Passo 3:** importação segura — validação do arquivo, resumo antes de confirmar e backup automático dos dados atuais antes de substituir.
- **05/12/2026 — Passo 4:** este README.
- **05/12/2026 — Passo 5:** validações de cadastro — sem nome duplicado, sem BPM fora de 40 a 240 e sem data de culto no passado.
- **05/12/2026 — Passo 6:** Firebase atualizado de 10.8.0 para 10.14.1 e JavaScript dividido em `app.js` (o `index.html` caiu de 2.528 para 828 linhas); `sw.js` v2 com `app.js` no cache offline.
- **05/12/2026 — Passo 7:** revisão final — nota 8,0/10 (era 7,0/10).

## O que falta

- Popular o banco com dados reais (cantores, repertório e escalas) — o sistema está sem uso desde 13/11/2026.
- O modelo de dados ainda é um documento único com listas: há limite de 1 MB por documento e edições simultâneas podem se sobrescrever.
- O cadastro por e-mail continua aberto no console (não há como desligar só o cadastro sem desligar o login).
- Backup automático na nuvem só existe no plano pago do Firebase; o backup atual é manual.
