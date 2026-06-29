# FocusOS
## Product Requirements Document (MVP)

---

# Visão

FocusOS é uma aplicação web (PWA) desenvolvida para pessoas com TDAH.

O objetivo não é organizar tarefas.

O objetivo é reduzir a carga cognitiva necessária para decidir qual tarefa executar e ajudar o usuário a entrar em ação.

O sistema deve atuar como um copiloto executivo.

---

# Filosofia

O usuário não deve precisar pensar:

- O que fazer?
- Por onde começar?
- Quanto tempo isso leva?

O sistema deve responder essas perguntas automaticamente.

---

# Público-alvo

- Adultos com TDAH
- Desenvolvedores
- Estudantes
- Pessoas que trabalham remotamente
- Profissionais que executam múltiplos projetos simultaneamente

---

# Stack

Frontend

- React
- Vite
- TypeScript
- React Router
- TanStack Query
- TailwindCSS
- shadcn/ui
- Framer Motion

Backend

- Supabase

Banco

- PostgreSQL (Supabase)

Autenticação

- Supabase Auth

IA

- OpenAI API

PWA

- vite-plugin-pwa

Deploy

- Vercel

---

# Objetivos do MVP

O usuário deve conseguir:

✔ capturar tarefas rapidamente

✔ planejar o dia

✔ iniciar uma sessão de foco

✔ visualizar apenas a próxima ação

✔ dividir tarefas grandes em pequenas etapas

✔ acompanhar progresso

---

# Estrutura

## Projeto

Exemplo

AgendaClin

Sistema Restaurante

Aulas Machine Learning

Consultoria

---

## Missão

Cada projeto possui diversas missões.

Exemplo

Projeto:
AgendaClin

Missões:

Implementar Login

Criar Dashboard

Sistema de Pagamentos

---

## Passo

Cada missão possui pequenos passos.

Nunca maiores que 30 minutos.

Exemplo

Missão

Implementar Login

Passos

- Criar endpoint

- Criar DTO

- Criar Service

- Criar testes

- Validar login

---

# Dashboard

A Home NÃO é um dashboard tradicional.

Ela responde apenas:

"O que faço agora?"

Tela

Bom dia Marcus

Energia:
🙂 Boa

Tempo disponível:
2h

Sua próxima missão

Implementar Login

Próximo passo

Criar AuthController

Tempo estimado

15 minutos

Botões

Começar

Estou travado

Pular

---

# Planejamento diário

Todo início do dia

Perguntas

Como você está?

😀 Excelente

🙂 Bem

😐 Médio

😵 Exausto

Quanto tempo você tem hoje?

30 min

1 hora

2 horas

4 horas

Livre

O sistema monta automaticamente o plano do dia.

---

# Sessão de foco

Botão

Começar

Abre

Cronômetro

Tempo restante

Próximo passo

Notas rápidas

Concluir

Pausar

---

# Modo travado

Botão

Estou travado

Pergunta

O que está acontecendo?

- Não sei por onde começar

- Está muito grande

- Estou cansado

- Estou distraído

- Estou com medo de errar

Dependendo da resposta

IA gera uma solução.

---

# IA

Feature principal

Recebe

Implementar pagamentos Stripe

Retorna

1 Criar conta Stripe

2 Criar API Key

3 Criar endpoint

4 Criar webhook

5 Testar webhook

6 Atualizar documentação

---

# Captura rápida

Atalho

Ctrl + Shift + Space

Abre modal

Digite qualquer coisa

Enter

Salva automaticamente na Inbox

---

# Inbox

Tudo vai primeiro para Inbox.

Depois o usuário organiza.

Nunca exigir categoria obrigatória.

---

# Sistema de Energia

Campo diário

Energia

Excelente

Boa

Normal

Ruim

Péssima

No futuro

IA aprende padrões.

---

# Relatórios

Tempo focado

Missões concluídas

Tempo médio por missão

Quantidade de interrupções

Dias consecutivos

---

# PWA

Instalável

Offline para leitura

Cache

Notificações Push

---

# Banco

users

id

name

email

avatar

timezone

created_at

---

projects

id

user_id

title

color

icon

status

created_at

---

missions

id

project_id

title

description

priority

estimated_minutes

status

created_at

---

steps

id

mission_id

title

estimated_minutes

order

completed

created_at

---

focus_sessions

id

mission_id

started_at

finished_at

duration

interruptions

---

energy_logs

id

user_id

date

energy

available_minutes

---

inbox

id

user_id

text

processed

created_at

---

# Estados

Projeto

Ativo

Arquivado

Concluído

---

Missão

Não iniciada

Em andamento

Concluída

Pausada

---

Passo

Pendente

Executando

Concluído

---

# Design

Minimalista

Muito espaço em branco

Poucas cores

Sem excesso de gráficos

Máximo de foco

Tipografia grande

Animações suaves

Sem distrações

---

# Roadmap

MVP

Login

Projetos

Missões

Passos

Foco

Inbox

IA

PWA

v1.1

Calendário

Hábitos

Notificações inteligentes

Widgets

v1.2

IA aprende padrões

Estimativa automática

Planejamento semanal

Reorganização automática

v2

Modo hiperfoco

Integração Google Calendar

Integração GitHub

Integração Jira

Integração Linear

Integração Notion

v3

Assistente conversacional

"Tenho duas horas livres"

IA monta todo o restante do dia

---

# Regra principal

Toda tela deve responder apenas uma pergunta:

"O que ajuda o usuário a começar a agir?"

Qualquer funcionalidade que aumente carga cognitiva deve ser removida.
