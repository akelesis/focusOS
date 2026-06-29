# FocusOS

FocusOS e uma PWA para reduzir a carga cognitiva de decidir o que fazer agora.

O MVP atual roda 100% no navegador com `localStorage`, mantendo o modelo de dados alinhado ao PRD: projetos, missoes, passos, sessoes de foco, energia e inbox. A integracao com Supabase/OpenAI pode entrar na camada de persistencia/IA sem mudar o fluxo principal.

## Rodar localmente

```bash
npm install
npm run dev
```

Build de producao:

```bash
npm run build
```

## Fluxos entregues

- Check-in diario com energia e tempo disponivel.
- Plano automatico do dia com a proxima acao.
- Sessao de foco com timer, notas, pausa, interrupcoes e conclusao.
- Modo travado com plano de destravamento por motivo.
- Inbox com captura rapida e atalho `Ctrl + Shift + Space`.
- Projetos, missoes e passos pequenos.
- Relatorios simples de tempo focado, passos concluidos e energia.
- PWA com service worker e manifest.

## Proximos encaixes

- Trocar `src/lib/storage.ts` por repositorios Supabase.
- Trocar `src/lib/stuck.ts` por chamada a OpenAI.
- Ativar Supabase Auth antes de persistir dados por usuario real.
