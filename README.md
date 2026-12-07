# Rotina Vitor

App web pessoal para organizar o dia: **hábitos com sequência (streak)**, **tarefas do dia**, **lembretes periódicos** e **notas / diário**.
Leve, mobile-first, tema escuro, instalável como PWA. Roda em **um único container Docker** na porta **3005**.

- Backend: Node.js + Express + better-sqlite3 (tabelas criadas automaticamente)
- Frontend: React + Vite + Tailwind CSS (compilado e servido pelo próprio backend)
- Banco: SQLite em `./data/rotina.db` (volume `./data:/app/data`)
- Fuso: `America/Campo_Grande`. Virada de dia, streaks, tarefas e lembretes usam sempre esse fuso.

---

## 1. Instalação na VM

```bash
# 1) Pasta do projeto
mkdir -p /root/rotina-vitor
cd /root/rotina-vitor

# 2) Código (escolha um)
git clone https://github.com/Vitor-Goulart-22/rotina-vitor.git .
#   ...ou copie os arquivos do projeto para esta pasta

# 3) Configuração
cp .env.example .env
nano .env
```

Preencha o `.env`:

| Variável | O que é |
|---|---|
| `APP_USER` | Usuário de login |
| `APP_PASSWORD` | Senha de login (use uma senha forte) |
| `SESSION_SECRET` | Segredo do cookie de sessão, com **no mínimo 32 caracteres**. Gere com `openssl rand -hex 32` |
| `SESSION_DAYS` | (opcional) Validade da sessão em dias. Padrão: `30` |
| `COOKIE_SECURE` | (opcional) `auto` (padrão: segue o `X-Forwarded-Proto` do proxy), `true` ou `false` |
| `TRUST_PROXY` | (opcional) Quantos proxies confiar (padrão `1`) ou o IP/sub-rede do proxy |

Para gerar o segredo direto no arquivo:

```bash
sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=$(openssl rand -hex 32)/" .env
```

## 2. Build e subida

```bash
cd /root/rotina-vitor
docker compose up -d --build
```

Conferir:

```bash
docker compose ps                         # deve ficar "healthy"
docker compose logs -f app                # mostra porta, fuso e a data de "hoje"
curl http://127.0.0.1:3005/api/health     # {"ok":true,"today":"AAAA-MM-DD","tz":"America/Campo_Grande"}
```

Atualizar depois de mudar o código:

```bash
cd /root/rotina-vitor
git pull
docker compose up -d --build
```

## 3. Proxy reverso externo (HTTPS)

O `docker-compose.yml` **não** tem Nginx, Traefik, Caddy nem Certbot. Aponte o proxy da outra VM para `http://IP_DESTA_VM:3005`.

- O proxy precisa enviar `X-Forwarded-Proto` e `X-Forwarded-For` (Nginx Proxy Manager já faz isso).
- O backend usa `trust proxy`. Assim o cookie de sessão sai como `Secure` quando o acesso externo é HTTPS, e o bloqueio de força bruta usa o IP real do cliente.
- **Recomendado:** libere a porta 3005 no firewall **só para o IP do proxy**. Com a porta aberta para todos, alguém poderia falar direto com o app e forjar `X-Forwarded-For`. Outra opção é definir `TRUST_PROXY=<IP do proxy>` no `.env`.

## 4. Backup

O script `scripts/backup.sh` copia o banco usando a API de backup do SQLite. A cópia sai consistente mesmo com o app rodando. Depois o script confere a integridade, comprime em `backups/rotina-AAAA-MM-DD-HHMM.db.gz` e apaga cópias com mais de 30 dias (ajuste com `KEEP_DAYS`).

Rodar manualmente:

```bash
/root/rotina-vitor/scripts/backup.sh
```

Agendar todo dia às 03:30 de Campo Grande (a VM está em UTC). Rode `crontab -e` e adicione:

```
30 7 * * * /root/rotina-vitor/scripts/backup.sh >> /root/rotina-vitor/backups/backup.log 2>&1
```

Restaurar:

```bash
cd /root/rotina-vitor
docker compose down
rm -f data/rotina.db-wal data/rotina.db-shm
gunzip -c backups/rotina-AAAA-MM-DD-HHMM.db.gz > data/rotina.db
docker compose up -d
```

## 5. Instalar no celular (PWA)

Abra o endereço HTTPS no navegador do celular:
- **Android (Chrome):** menu ⋮ → *Adicionar à tela inicial* / *Instalar app*.
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.

---

## Funcionalidades e regras

### Hoje
Data do dia, progresso dos hábitos, tarefas pendentes e lembretes vencidos. Daqui você marca hábitos, conclui ou adia tarefas, conclui lembretes, escreve o resumo do dia (salva sozinho) e cria notas rápidas.
Quando o app volta ao primeiro plano depois de um tempo, ele recarrega os dados. Assim, se o dia virou com o app aberto, a tela já mostra o dia novo.

### Hábitos
- Criar, editar (nome, ícone, cor), arquivar, restaurar e excluir.
- Marcar ou desmarcar hoje. Os quadradinhos dos últimos 7 dias também corrigem dias anteriores (datas futuras não são aceitas).
- **Streak atual** (`streak_atual`): dias consecutivos concluídos.
  - Feito hoje: conta de hoje para trás.
  - Não feito hoje, mas feito ontem: a sequência continua (você ainda pode fazer hoje).
  - Não feito nem ontem nem hoje: **0**.
- **Recorde** (`melhor_streak`): maior sequência do histórico.

### Tarefas
- Data (padrão: hoje) e prioridade **Alta / Média / Baixa**.
- Ordem: pendentes primeiro, depois prioridade.
- **Jogar para amanhã** (→): move a tarefa para o dia seguinte. O aviso que aparece tem *Desfazer*.
- Tarefas pendentes de dias anteriores geram um aviso no topo com **Mover todas para hoje** ou **Descartar** (exclui essas tarefas).
- *Próximos dias* lista as tarefas agendadas.

### Lembretes periódicos
- Regras: **a cada X dias**, **dia fixo da semana** ou **dia fixo do mês** (em meses mais curtos, o dia 31 vira o último dia do mês).
- Status: **Atrasado N dias**, **Vence hoje** ou **Próximo em N dias**.
- **Concluir** grava no histórico e calcula o próximo vencimento:
  - *A cada X dias*: X dias depois da data em que foi concluído.
  - *Semanal / mensal*: próxima ocorrência depois do vencimento atual (ou de hoje, se concluído com atraso).
- Dá para desfazer a última conclusão.

### Notas
- **Diário:** um resumo por data, com navegação entre dias e lista das entradas anteriores.
- **Notas rápidas:** cards com data, edição, exclusão, busca por texto e links clicáveis.

---

## Desenvolvimento local (opcional)

Requer Node 22+.

```bash
# backend (porta 3005)
cd server && npm install
APP_USER=dev APP_PASSWORD=dev SESSION_SECRET=$(openssl rand -hex 32) DATA_DIR=../data npm run dev

# frontend (porta 5173, faz proxy de /api para a 3005)
cd web && npm install && npm run dev

# testes da lógica de datas, streak e recorrência
cd server && npm test
```

## Estrutura

```
rotina-vitor/
├── Dockerfile               # multi-stage: build do web → deps do server → runtime com tzdata
├── docker-compose.yml       # porta 3005, volume ./data, TZ=America/Campo_Grande
├── .env.example
├── server/
│   ├── src/
│   │   ├── index.js         # Express, trust proxy, rotas, arquivos estáticos
│   │   ├── auth.js          # login, cookie HttpOnly assinado, bloqueio de força bruta
│   │   ├── db.js            # SQLite + criação das tabelas
│   │   ├── dates.js         # datas no fuso America/Campo_Grande
│   │   ├── streak.js        # streak atual e recorde
│   │   ├── recurrence.js    # recorrência dos lembretes
│   │   └── routes/          # habits, tasks, reminders, notes (notas + diário)
│   └── test/logic.test.js
└── web/
    ├── index.html
    ├── public/              # manifest, service worker, ícones
    └── src/                 # App, páginas (Hoje, Hábitos, Lembretes, Notas) e componentes
```

## API (resumo)

Tudo em `/api`, exceto login e health, exige sessão.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/login` · `/auth/logout` | Entrar / sair |
| GET | `/auth/session` · `/health` | Sessão atual / saúde e data de hoje |
| GET | `/today` | Painel do dia |
| GET/POST | `/habits` | Listar (`?archived=1`) / criar |
| PATCH/DELETE | `/habits/:id` | Editar ou arquivar / excluir |
| POST | `/habits/:id/toggle` | `{date?, done?}` marca ou desmarca |
| GET/POST | `/tasks` | Listar por `?date=` / criar |
| GET | `/tasks/overdue` · `/tasks/upcoming` | Atrasadas / futuras |
| PATCH/DELETE | `/tasks/:id` | Editar ou concluir / excluir |
| POST | `/tasks/:id/postpone` | Jogar para amanhã |
| POST | `/tasks/overdue/move-today` · `/tasks/overdue/discard` | Ações em massa |
| GET/POST | `/reminders` | Listar / criar |
| PATCH/DELETE | `/reminders/:id` | Editar ou arquivar / excluir |
| POST | `/reminders/:id/complete` · `/reminders/:id/undo` | Concluir / desfazer |
| GET | `/reminders/:id/history` | Histórico |
| GET/POST | `/notes` | Listar (`?q=` busca) / criar |
| PATCH/DELETE | `/notes/:id` | Editar / excluir |
| GET | `/journal` · `/journal/:date` | Entradas / entrada do dia |
| PUT | `/journal/:date` | Salvar resumo (vazio apaga) |
