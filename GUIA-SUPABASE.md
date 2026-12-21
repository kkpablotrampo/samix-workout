# 🏋️ Samix Workout 2.0 — Guia de publicação (Supabase + GitHub Pages)

Tudo **gratuito**. No fim, o app fica num link `https://SEU-USUARIO.github.io/samix-workout/`,
sua namorada instala no Android como app e ele funciona **sem o seu computador ligado**.

```
Celular (app instalado / PWA)  ──►  GitHub Pages (telas do app)
             │
             └──────────────►  Supabase (banco + login do admin + GIFs)
```

Tempo estimado: ~30 minutos na primeira vez.

---

## 1) Criar o projeto no Supabase

1. Entre em **https://supabase.com** → *Start your project* → faça login com o GitHub.
2. **New project** → nome `samix-workout` → crie uma senha do banco (guarde) → região **South America (São Paulo)** → *Create*.
3. Espere ~2 minutos até o projeto ficar pronto.

## 2) Criar as tabelas, regras de segurança e a pasta de GIFs

1. No menu lateral: **SQL Editor** → *New query*.
2. Abra o arquivo `supabase/schema.sql` no VS Code, copie **tudo**, cole e clique em **Run**.
3. Deve aparecer *Success*. (Pode rodar de novo sem problema se algo falhar no meio.)

## 3) Criar o SEU login de administrador

1. **Authentication → Users → Add user → Create new user**.
2. Coloque seu e-mail e uma senha forte. Marque **Auto Confirm User**. Crie.
3. Volte ao **SQL Editor**, abra `supabase/admin.sql`, troque `SEU-EMAIL@exemplo.com` pelo seu e-mail e clique **Run**.
   A consulta do final deve mostrar **1 linha com o seu e-mail**.
4. **Authentication → Sign In / Providers**: desative **Allow new users to sign up**.
   Assim ninguém consegue criar conta — só existe a sua.

> Só quem está na tabela `admins` consegue alterar a divisão, a biblioteca e apagar histórico.
> Isso é garantido **pelo banco** (RLS), não só escondendo botões. Mesmo que ela descubra a tela,
> o Supabase recusa a alteração.

## 4) Ligar o app ao Supabase

1. No Supabase: **Project Settings → API Keys** (e **Data API** para a URL).
2. Copie a **Project URL** e a chave **publishable** (`sb_publishable_...`) — ou a antiga **anon**.
3. Cole em `frontend/js/config.js`:

```js
SUPABASE_URL: 'https://abcdefgh.supabase.co',
SUPABASE_KEY: 'sb_publishable_xxxxxxxx',
```

⚠️ **Nunca** use a chave *secret* / *service_role* no app.

## 5) Testar no computador

```powershell
npm start
```

Abra **http://localhost:5173**. Teste: entrar com o 🔒, criar um treino, enviar um GIF na
Biblioteca, vincular ao exercício e fazer um treino de teste. (Depois apague o teste no Histórico.)

## 6) (Opcional) Trazer os dados da versão antiga (1.x)

Se você já montou algo na versão com servidor Node:

```powershell
node tools/migrate-to-supabase.mjs --db "C:\Users\pablo\Downloads\samix-workout\samix-workout\backend\src\database\db.json" `
  --media "C:\Users\pablo\Downloads\samix-workout\samix-workout\backend\storage\media" `
  --email SEU@EMAIL.com --password SUA_SENHA
```

> Este script **não foi testado com o seu `db.json` real**. Ele mostra o que importou e para no
> primeiro erro; pode rodar de novo sem duplicar. Se der erro, me mande a saída do terminal.
> Se ainda não tinha montado nada importante, pule esta etapa.

## 7) Publicar no GitHub Pages

1. Crie uma conta em **https://github.com** (se não tiver) e um repositório **público** chamado `samix-workout`
   (no plano grátis, o GitHub Pages exige repositório público).
2. No VS Code: ícone **Source Control** → *Initialize Repository* → escreva uma mensagem → **Commit**
   → **Publish Branch** → escolha o repositório público.
   (Ou pelo terminal: `git init`, `git add .`, `git commit -m "Samix 2.0"`, `git branch -M main`,
   `git remote add origin https://github.com/SEU-USUARIO/samix-workout.git`, `git push -u origin main`.)
3. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Aba **Actions**: o fluxo **Publicar app** roda sozinho (~1 min). O link aparece no resumo dele.

> A chave pública no repositório não é problema: quem protege é o RLS. A senha do admin e a chave
> secreta **nunca** vão para o código.

## 8) Evitar que o Supabase "durma"

No plano grátis, projetos com pouca atividade em 7 dias são pausados (os dados não se perdem; dá
para retomar no painel). Se ela treina quase todo dia, o próprio uso já mantém ativo. Como garantia extra:

1. GitHub → repositório → **Settings → Secrets and variables → Actions → New repository secret**.
2. Crie `SUPABASE_URL` e `SUPABASE_KEY` (a mesma chave pública).
3. O fluxo **Manter Supabase ativo** faz uma leitura a cada 3 dias. Teste em *Actions → Run workflow*.

Isso reduz bem o risco, mas não é garantia absoluta: o GitHub pode atrasar ou desativar agendamentos
em repositórios sem commits por muito tempo. Se receber e-mail de aviso do Supabase, basta abrir o painel.

## 9) Instalar no Android dela

1. No celular dela, abra o link do GitHub Pages no **Chrome**.
2. Menu **⋮ → Instalar app** (ou *Adicionar à tela inicial*).
3. Pronto: ícone do Samix na tela, abre em tela cheia, sem barra do navegador.

## 10) Como atualizar o app

- **Treinos, exercícios e GIFs:** você muda pelo próprio app (entrando como admin, no seu celular ou PC).
  Ela vê na próxima vez que abrir — não precisa publicar nada.
- **Código (telas, funções):** faça commit + push. Em ~1 minuto o GitHub publica, e o app dela mostra
  o aviso **"Nova versão disponível → Atualizar"**.

## Como funciona sem internet

| Situação | Funciona? |
|---|---|
| Abrir o app e ver a divisão já carregada antes | ✅ (cache) |
| Ver GIFs já abertos antes | ✅ (cache) |
| Fazer o treino e marcar séries/descanso | ✅ (salvo no celular) |
| Finalizar o treino | ✅ fica na fila e é enviado sozinho quando a internet voltar |
| Editar divisão / enviar GIF / login admin | ❌ precisa de internet |

## Limites do plano grátis (para esse app, sobra muito)

- Banco de 500 MB e 1 GB de arquivos no Supabase → caberiam centenas de GIFs.
- O app limita cada GIF/vídeo a 20 MB (prefira GIFs de 1–5 MB: carregam rápido no 4G).
- O plano grátis do Supabase **não tem backup baixável**: use de vez em quando o botão
  **💾 Baixar backup** (tela de conta do admin). Ele salva divisão, biblioteca e histórico em `.json`;
  os arquivos GIF continuam no Supabase (o backup guarda o link de cada um).

## Privacidade — o que é público

Para ela não precisar de login, **a leitura é pública**: quem tiver o link do app consegue ver a
divisão e o histórico (nada de dados pessoais além disso). Também é possível, tecnicamente, registrar
um treino sem login. **Alterar ou apagar** qualquer coisa continua só com o seu login.
Se um dia quiser histórico privado, dá para adicionar um login para ela também.
