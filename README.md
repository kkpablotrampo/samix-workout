# 🏋️ Samix Workout 2.0

App de treino (PWA instalável no Android) com **Supabase** no lugar do servidor local.
O passo a passo completo de publicação está em **[GUIA-SUPABASE.md](GUIA-SUPABASE.md)**.

## Rodar no computador

```powershell
npm start        # http://localhost:5173  (precisa do config.js preenchido)
```

## Estrutura (camadas)

```
frontend/
├─ index.html, manifest.webmanifest, sw.js   → app instalável + cache offline
├─ assets/css, assets/icons
└─ js/
   ├─ config.js          → URL e chave pública do Supabase
   ├─ main.js            → rotas e inicialização
   ├─ core/              → cliente Supabase (fetch puro), roteador, erros, PWA
   ├─ models/            → formato dos dados + validação
   ├─ repositories/      → acesso às tabelas / Storage
   ├─ services/          → regras de negócio (treino, histórico, fila offline, backup)
   ├─ state/             → dados locais (sessão admin, progresso, fila)
   ├─ views/             → telas (controllers da interface)
   ├─ components/        → peças reutilizáveis (modal, painel de execução, timer...)
   └─ utils/
supabase/
├─ schema.sql            → tabelas, RLS, Storage e funções
└─ admin.sql             → cadastra o admin
tools/                   → servidor local, versão do service worker, migração da v1
.github/workflows/       → publicação no GitHub Pages + keep-alive
```

O antigo `backend/` (controllers/services/repositories em Node) virou o **Supabase**: as regras que
antes ficavam no servidor agora estão nas **políticas RLS** e nas funções `finish_session`,
`reorder_exercises` e `is_admin` do `schema.sql`.
