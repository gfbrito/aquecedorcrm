# CRM-WPP Grafana Dashboard

Guia para configuração do monitoramento da infraestrutura do SaaS WhatsApp CRM.

## Pré-requisitos

1. **Prometheus** instalado e configurado para coletar métricas dos serviços:
   - Backend: `http://backend:3000/metrics`
   - WhatsApp Service: `http://whatsapp-service:3001/metrics`
2. **Grafana** (versão 9.0+) com acesso ao Prometheus.

## Configuração Passo a Passo

### 1. Adicionar Datasource
1. No Grafana, vá em **Configuration** -> **Data Sources**.
2. Clique em **Add data source** e selecione **Prometheus**.
3. No campo **URL**, insira o endereço do seu servidor Prometheus (ex: `http://prometheus:9090`).
4. Importante: Defina o **UID** do datasource como `prometheus`. Caso use outro UID, você precisará editar o JSON do dashboard ou ajustá-lo após a importação.

### 2. Importar Dashboard
1. Vá em **Dashboards** -> **Import**.
2. Clique em **Upload JSON file** e selecione o arquivo `overview.json` presente nesta pasta.
3. Se solicitado, selecione o datasource Prometheus configurado anteriormente.
4. Clique em **Import**.

## Métricas Disponíveis

O dashboard `overview.json` inclui os seguintes painéis:

| Painel | Métrica Base | Descrição |
|--------|--------------|-----------|
| **Active Socket.io Connections** | `socketio_connections_active` | Número total de clientes WebSocket conectados no momento. |
| **Request Rate (1m)** | `http_request_duration_seconds_count` | Taxa de requisições HTTP por segundo, agrupadas por método e rota. |
| **Queue Throughput (5m)** | `bullmq_jobs_total` | Taxa de processamento de filas (campaigns, events, etc) filtradas por status "completed". |
| **Avg Job Duration** | `bullmq_job_duration_seconds` | Tempo médio de execução de cada job nas filas. |

## Ajustando o Dashboard

Caso algum painel apareça vazio:
- Verifique se os labels de `queue` e `tier` estão sendo enviados corretamente (visível em `/metrics`).
- Certifique-se de que o datasource no painel está apontando para o seu Prometheus.
- O campo `uid` no JSON é `crm-wpp-infra`. Você pode alterá-lo nas configurações do dashboard se desejar.
