# novafin-app

Controle financeiro pessoal (pt-BR, BRL), tema futurista. App web em `www/` empacotado com Capacitor para Android.

- Dados salvos localmente (valores em centavos); anexos em IndexedDB.
- Migra automaticamente dados da versão anterior (`novafin.v1`).
- APK: gerado pelo workflow **Build APK** e publicado como `NovaFin.apk` na raiz.
- Atualizações do APK usam sempre a mesma chave de assinatura (`android/app/debug.keystore`). Se a versão instalada foi assinada por outra chave, exporte um backup (⚙ Dados), reinstale e importe.
