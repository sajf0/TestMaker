package com.testmaker.app;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean backPressPending = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PdfSaverPlugin.class);
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            // The paper preview is a scaled-down A4 page, so its exponents and
            // subscripts are drawn below Android's default 8px minimum font size.
            // Enforcing that minimum (or the system text zoom) enlarges them and
            // breaks the math layout, which is computed from the intended sizes.
            android.webkit.WebSettings settings = getBridge().getWebView().getSettings();
            settings.setMinimumFontSize(1);
            settings.setMinimumLogicalFontSize(1);
            settings.setTextZoom(100);
        }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                handleBackPress();
            }
        });
    }

    private void handleBackPress() {
        if (backPressPending) return;
        if (getBridge() == null || getBridge().getWebView() == null) {
            finish();
            return;
        }

        backPressPending = true;
        getBridge().getWebView().evaluateJavascript(
            "window.handleNativeBack ? window.handleNativeBack() : false",
            handled -> {
                backPressPending = false;
                if (!"true".equals(handled)) finish();
            }
        );
    }
}
