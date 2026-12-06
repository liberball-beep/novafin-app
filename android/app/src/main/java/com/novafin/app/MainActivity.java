package com.novafin.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private String pending = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        capture(getIntent());
        bridge.getWebView().addJavascriptInterface(new NovaNative(), "NovaNative");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        capture(intent);
        js("window.checkNative && window.checkNative()");
    }

    private void capture(Intent i) {
        if (i == null) return;
        try {
            JSONObject o = new JSONObject();
            if (Intent.ACTION_SEND.equals(i.getAction()) && i.getStringExtra(Intent.EXTRA_TEXT) != null) {
                o.put("text", i.getStringExtra(Intent.EXTRA_TEXT));
            } else if (i.getStringExtra("novafin_action") != null) {
                o.put("action", i.getStringExtra("novafin_action"));
            } else return;
            pending = o.toString();
            i.removeExtra("novafin_action");
            i.removeExtra(Intent.EXTRA_TEXT);
        } catch (Exception e) { /* ignora */ }
    }

    private void js(String code) {
        runOnUiThread(() -> bridge.getWebView().evaluateJavascript(code, null));
    }

    public class NovaNative {
        @JavascriptInterface
        public void setWidget(String saldo, String fatura) { BalanceWidget.refresh(getApplicationContext(), saldo, fatura); }

        @JavascriptInterface
        public String consume() { String p = pending; pending = null; return p; }

        @JavascriptInterface
        public boolean bioAvailable() {
            return BiometricManager.from(MainActivity.this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
        }

        @JavascriptInterface
        public void biometric() {
            runOnUiThread(() -> {
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle("Desbloquear novafin")
                        .setNegativeButtonText("Usar PIN")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                        .build();
                BiometricPrompt bp = new BiometricPrompt(MainActivity.this, ContextCompat.getMainExecutor(MainActivity.this),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { js("window.__bio && window.__bio(true)"); }
                        });
                bp.authenticate(info);
            });
        }
    }
}
