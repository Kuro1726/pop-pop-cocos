package io.github.kuro1726.poppop;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Locale;

/** Full-screen window around the web build. Every file ships inside the app, which has no internet permission. */
public class MainActivity extends Activity {
    // Reserved by Android for files inside an app; it does not point to a server.
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int SKY = 0xFF65C5F5;
    // The game listens for Escape: it closes the open panel, or returns to the title screen.
    private static final String PRESS_BACK = "document.getElementById('GameCanvas').dispatchEvent("
        + "new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true}))";
    private FrameLayout frame;
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(SKY);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true); // no text menu while a finger rests on the screen
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Files());
        frame = new FrameLayout(this);
        frame.setBackgroundColor(SKY);
        frame.addView(web);
        setContentView(frame);
        // Keep the game clear of the camera hole.
        frame.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = i.getDisplayCutout();
                if (c == null) v.setPadding(0, 0, 0, 0);
                else v.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
            }
            return i;
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        web.loadUrl(ORIGIN + "index.html?lang=" + Locale.getDefault().getLanguage());
    }

    private void back() { web.evaluateJavascript(PRESS_BACK, null); }

    @Override
    public void onBackPressed() { back(); }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() {
        frame.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private final class Files extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if (!r.getUrl().toString().startsWith(ORIGIN)) return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", null, null);
            String path = r.getUrl().getPath().substring(1);
            try {
                String type = type(path);
                return new WebResourceResponse(type, type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null, getAssets().open("web/" + path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
        }

        private String type(String path) {
            switch (path.substring(path.lastIndexOf('.') + 1)) {
                case "html": return "text/html";
                case "css": return "text/css";
                case "js": return "text/javascript";
                case "json": return "application/json";
                case "png": return "image/png";
                case "jpg": return "image/jpeg";
                case "mp3": return "audio/mpeg";
                case "wav": return "audio/wav";
                case "ttf": return "font/ttf";
                case "wasm": return "application/wasm";
                default: return "application/octet-stream";
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (r.getUrl().toString().startsWith(ORIGIN)) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(r.getUrl().toString()))); } catch (Exception e) { /* no browser installed */ }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate(); // the system reclaimed the page's memory; the round is already saved
            return true;
        }
    }
}
