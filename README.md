# novafin-app

Controle financeiro pessoal (pt-BR, BRL), tema futurista. App web em `www/` empacotado com Capacitor para Android.

- Dados salvos localmente (valores em centavos); anexos em IndexedDB.
- Migra automaticamente dados da versão anterior (`novafin.v1`).
- APK: gerado pelo workflow **Build APK** e publicado como `NovaFin.apk` na raiz.
- Atualizações do APK usam sempre a mesma chave de assinatura (`android/app/debug.keystore`). Se a versão instalada foi assinada por outra chave, exporte um backup (⚙ Dados), reinstale e importe.

## Novidades da versão 2.8

- **Orçamento com sobra acumulada** (por categoria) e **regras de categorização** editáveis ("contém X → categoria Y"), usadas ao lançar, colar SMS e importar CSV.
- **Conferência** de lançamentos (✔) com filtro e ação em massa.
- **Contas a pagar/receber** (com repetição mensal), alertas de vencimento e lançamento automático ao pagar.
- **Moeda estrangeira** (cotação e valor original) nos lançamentos.
- **Patrimônio líquido** (bancos + investimentos + bens − dívidas − faturas) com evolução mensal; **Dívidas** com tabela Price, pagamento de parcela e simulação de quitação; **Projetos** (limite de gastos por tag).
- **Relatórios:** fluxo de caixa projetado de 30 dias, comparativo anual e exportação para Excel (.xls).
- **Widget de saldo e próxima fatura** (valores ocultos se houver PIN ou "ocultar valores").

## Novidades da versão 2.6

- **Parcelas:** prévia ao lançar, mover a série inteira ±1 mês, "Pagar fatura" no extrato do cartão, conferência da fatura com o total do banco e painel de parcelas a vencer (12 meses, em Relatórios).
- **Orçamento:** sugestão pela média de 3 meses, orçamento total do mês (com alerta) e evolução por categoria nos Relatórios.
- **Dividir despesa** com alguém (parte dele(a)), lista "A receber" no Resumo e lançamento opcional do reembolso.
- **Desfazer** após excluir/editar/importar/ações em massa; **seleção em massa** (categoria, tag, excluir); **busca global** (🔍).
- **Importação CSV** de bancos/faturas (`;` ou `,`, valores negativos, "Parcela x de y", cartão de crédito) com detecção de duplicidades; aviso de lançamento duplicado.
- **Auto-categorização** pela descrição (histórico e parcial).
- **Calendário** (lançamentos, recorrentes previstas, vencimentos), **reserva de emergência**, painel de **assinaturas**, **lembrete diário** e **backups automáticos locais** (7 dias) em ⚙ Ajustes.

## Novidades da versão 2.2

- **Fatura do cartão** com pagamento (total/parcial) e **débito automático** no vencimento.
- **Transferência entre bancos** com bloqueio de saldo insuficiente; o saldo de cada banco vem de um único razão (`ledger`).
- **Editar série parcelada** inteira, **tags** e **vários anexos** por transação.
- **Colar SMS/notificação** ou **compartilhar texto para o app**: sempre mostra um resumo e permite editar antes de lançar.
- **Relatórios** (mês, ano ou período livre) com exportação em PDF e CSV.
- **Recorrentes** com reajuste anual (%).
- **Ajustes**: tema claro, ocultar valores ao abrir, alertas configuráveis, dia/hora do resumo semanal, biometria (só desbloqueia; o PIN continua obrigatório para removê-lo).
- **Widget** de lançamento rápido e atalhos do ícone do app.
- **Google Drive**: sincronização opcional (pasta oculta do app, sem anexos).

### Configurar o Google Drive
1. Crie um projeto em console.cloud.google.com e ative a *Google Drive API*.
2. Tela de permissão OAuth: Externo → **Publicar aplicativo** (senão a autorização expira em 7 dias).
3. Credenciais → ID do cliente OAuth → tipo **TVs e dispositivos de entrada limitada**.
4. Em Ajustes → Google Drive, cole Client ID e Secret, toque em Conectar e digite o código em google.com/device.
