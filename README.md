# novafin-app

Controle financeiro pessoal (pt-BR, BRL), tema futurista. App web em `www/` empacotado com Capacitor para Android.

- Dados salvos localmente (valores em centavos); anexos em IndexedDB.
- Migra automaticamente dados da versão anterior (`novafin.v1`).
- APK: gerado pelo workflow **Build APK** e publicado como `NovaFin.apk` na raiz.
- Atualizações do APK usam sempre a mesma chave de assinatura (`android/app/debug.keystore`). Se a versão instalada foi assinada por outra chave, exporte um backup (⚙ Dados), reinstale e importe.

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
