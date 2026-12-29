package com.cinider.android;

import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.net.URISyntaxException;

public class MainActivity extends BridgeActivity {

    private final ArrayDeque<PendingPermission> permissionQueue = new ArrayDeque<>();
    private final ArrayList<WebView> popupWebViews = new ArrayList<>();
    private final ArrayList<WebView> popupInitialLoadAllowances = new ArrayList<>();
    private Dialog permissionDialog;
    private boolean playerNavigationActive;
    private OnBackPressedCallback backPressedCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        WebView webView = getBridge().getWebView();
        webView.getSettings().setSupportMultipleWindows(true);
        webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(true);
        getBridge().setWebViewClient(new PlayerWebViewClient(getBridge(), false));
        webView.setWebChromeClient(new PlayerWebChromeClient(getBridge()));

        backPressedCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                handleBackPressed();
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backPressedCallback);
    }

    private void handleBackPressed() {
        if (permissionDialog != null && permissionDialog.isShowing()) {
            permissionDialog.cancel();
            return;
        }

        if (!popupWebViews.isEmpty()) {
            WebView popup = popupWebViews.get(popupWebViews.size() - 1);
            if (popup.canGoBack()) {
                popup.goBack();
            } else {
                closePopup(popup);
            }
            return;
        }

        WebView webView = getBridge().getWebView();
        if (isPlayerContext(webView) && webView.canGoBack()) {
            webView.goBack();
            return;
        }

        backPressedCallback.setEnabled(false);
        try {
            getOnBackPressedDispatcher().onBackPressed();
        } finally {
            backPressedCallback.setEnabled(true);
        }
    }

    private boolean isPlayerContext(WebView view) {
        if (popupWebViews.contains(view)) return true;
        if (view != getBridge().getWebView()) return false;

        String url = view.getUrl();
        if (isWatchUrl(url)) {
            playerNavigationActive = true;
        } else if (isAppOrigin(url)) {
            playerNavigationActive = false;
        }
        return playerNavigationActive;
    }

    private static boolean isWatchUrl(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        String path = uri.getPath();
        String fragment = uri.getFragment();
        return (path != null && (path.equals("/watch") || path.startsWith("/watch/")))
            || (fragment != null && (fragment.equals("/watch") || fragment.startsWith("/watch/")));
    }

    private boolean isAppOrigin(String url) {
        String appUrl = getBridge().getLocalUrl();
        if (url == null || appUrl == null) return false;
        Uri appUri = Uri.parse(appUrl);
        Uri targetUri = Uri.parse(url);
        return isWebScheme(appUri) && isWebScheme(targetUri) && sameOrigin(appUri, targetUri);
    }

    private static boolean isWebScheme(Uri uri) {
        String scheme = uri.getScheme();
        return "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme);
    }

    private static boolean sameOrigin(Uri first, Uri second) {
        if (first.getHost() == null || second.getHost() == null) return false;
        if (!first.getScheme().equalsIgnoreCase(second.getScheme())) return false;
        if (!first.getHost().equalsIgnoreCase(second.getHost())) return false;
        return effectivePort(first) == effectivePort(second);
    }

    private static int effectivePort(Uri uri) {
        if (uri.getPort() != -1) return uri.getPort();
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    private static String targetHost(Uri uri) {
        if (uri.getHost() != null && !uri.getHost().isEmpty()) return uri.getHost();
        if (uri.getScheme() != null) return uri.getScheme() + ":";
        return uri.toString();
    }

    private void requestPermission(String message, Runnable onAllow) {
        runOnUiThread(() -> {
            permissionQueue.addLast(new PendingPermission(message, onAllow));
            showNextPermission();
        });
    }

    private void showNextPermission() {
        if (permissionDialog != null || permissionQueue.isEmpty() || isFinishing()) return;

        PendingPermission pending = permissionQueue.removeFirst();
        Dialog dialog = new Dialog(this);
        permissionDialog = dialog;
        dialog.setCancelable(true);
        dialog.setCanceledOnTouchOutside(false);

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(28), dp(26), dp(28), dp(24));
        panel.setBackground(panelBackground());

        TextView title = new TextView(this);
        title.setText("Allow navigation?");
        title.setTextColor(Color.WHITE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 25);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        panel.addView(title);

        TextView body = new TextView(this);
        body.setText(pending.message);
        body.setTextColor(0xFFD0CBD0);
        body.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        body.setPadding(0, dp(12), 0, dp(24));
        panel.addView(body);

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        Button allow = createDialogButton("Allow", true);
        Button deny = createDialogButton("Deny", false);
        buttons.addView(allow, new LinearLayout.LayoutParams(0, dp(52), 1));
        LinearLayout.LayoutParams denyParams = new LinearLayout.LayoutParams(0, dp(52), 1);
        denyParams.setMargins(dp(12), 0, 0, 0);
        buttons.addView(deny, denyParams);
        panel.addView(buttons);
        dialog.setContentView(panel);

        final boolean[] resolved = { false };
        Runnable cancel = () -> resolvePermission(dialog, pending, false, resolved);
        allow.setOnClickListener(view -> resolvePermission(dialog, pending, true, resolved));
        deny.setOnClickListener(view -> cancel.run());
        dialog.setOnCancelListener(ignored -> cancel.run());

        dialog.show();
        Window window = dialog.getWindow();
        if (window != null) {
            window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            WindowManager.LayoutParams attributes = window.getAttributes();
            attributes.width = Math.max(
                dp(1),
                Math.min(getResources().getDisplayMetrics().widthPixels - dp(48), dp(560))
            );
            attributes.height = WindowManager.LayoutParams.WRAP_CONTENT;
            attributes.gravity = Gravity.CENTER;
            attributes.dimAmount = 0.72f;
            window.setAttributes(attributes);
        }
        allow.requestFocus();
    }

    private void resolvePermission(Dialog dialog, PendingPermission pending, boolean allowed, boolean[] resolved) {
        if (resolved[0]) return;
        resolved[0] = true;
        if (permissionDialog == dialog) permissionDialog = null;
        dialog.dismiss();
        if (allowed) pending.onAllow.run();
        showNextPermission();
    }

    private Button createDialogButton(String label, boolean primary) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        button.setTextColor(Color.WHITE);
        button.setAllCaps(false);
        button.setFocusable(true);
        button.setFocusableInTouchMode(true);
        button.setBackground(buttonBackground(primary, false));
        button.setOnFocusChangeListener((view, focused) -> button.setBackground(buttonBackground(primary, focused)));
        return button;
    }

    private GradientDrawable panelBackground() {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(0xF2151015);
        drawable.setCornerRadius(dp(20));
        drawable.setStroke(dp(1), 0x66FFFFFF);
        return drawable;
    }

    private GradientDrawable buttonBackground(boolean primary, boolean focused) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(primary ? 0xFFCC2D1F : (focused ? 0x44FFFFFF : 0x22FFFFFF));
        drawable.setCornerRadius(dp(12));
        drawable.setStroke(dp(1), focused ? Color.WHITE : 0x55FFFFFF);
        return drawable;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void openPopup(Message resultMessage) {
        if (resultMessage == null) {
            Log.e("Cinider", "Popup request did not include a result message");
            return;
        }
        Object messageObject = resultMessage.obj;
        if (!(messageObject instanceof WebView.WebViewTransport)) {
            Log.e("Cinider", "Popup request did not include a WebView transport");
            return;
        }

        WebView popup = new WebView(this);
        WebSettings settings = popup.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        popup.setWebViewClient(new PlayerWebViewClient(getBridge(), true));
        popup.setWebChromeClient(new PlayerWebChromeClient(getBridge()));

        ViewGroup content = findViewById(android.R.id.content);
        content.addView(popup, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        popupWebViews.add(popup);
        popupInitialLoadAllowances.add(popup);

        WebView.WebViewTransport transport = (WebView.WebViewTransport) messageObject;
        transport.setWebView(popup);
        resultMessage.sendToTarget();
    }

    private void closePopup(WebView popup) {
        popupWebViews.remove(popup);
        popupInitialLoadAllowances.remove(popup);
        popup.stopLoading();
        if (popup.getParent() instanceof ViewGroup) {
            ((ViewGroup) popup.getParent()).removeView(popup);
        }
        popup.destroy();
        if (popupWebViews.isEmpty()) {
            getBridge().getWebView().requestFocus();
        }
    }

    private void openExternalUri(Uri uri) {
        try {
            Intent intent = "intent".equalsIgnoreCase(uri.getScheme())
                ? Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                : new Intent(Intent.ACTION_VIEW, uri);
            intent.setAction(Intent.ACTION_VIEW);
            intent.setComponent(null);
            intent.setSelector(null);
            intent.setFlags(0);
            startActivity(intent);
        } catch (ActivityNotFoundException error) {
            Log.w("Cinider", "No app can open the approved URI: " + uri, error);
            Toast.makeText(this, "No app can open this link", Toast.LENGTH_LONG).show();
        } catch (URISyntaxException error) {
            Log.e("Cinider", "The approved URI is invalid: " + uri, error);
            Toast.makeText(this, "This link is invalid", Toast.LENGTH_LONG).show();
        }
    }

    private final class PlayerWebViewClient extends BridgeWebViewClient {
        private final boolean popup;

        PlayerWebViewClient(Bridge bridge, boolean popup) {
            super(bridge);
            this.popup = popup;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (!(popup || isPlayerContext(view))) return super.shouldOverrideUrlLoading(view, request);

            Uri target = request.getUrl();
            // Let embeds load their automatic frame content; gate tapped links and top-frame navigation.
            if (!request.isForMainFrame() && isWebScheme(target) && !request.hasGesture()) return false;
            if (popup && request.isForMainFrame() && popupInitialLoadAllowances.remove(view) && isWebScheme(target)) {
                return false;
            }

            String currentUrl = view.getUrl();
            Uri current = Uri.parse(currentUrl == null ? "" : currentUrl);
            if (isWebScheme(target) && sameOrigin(current, target)) {
                return popup || !isAppOrigin(currentUrl)
                    ? false
                    : super.shouldOverrideUrlLoading(view, request);
            }

            String host = targetHost(target);
            String reason = request.hasGesture()
                ? "Cinider wants to open: " + host
                : "This page is redirecting to: " + host;
            requestPermission(reason, () -> {
                if (isWebScheme(target)) {
                    view.loadUrl(target.toString());
                } else {
                    openExternalUri(target);
                }
            });
            return true;
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            super.doUpdateVisitedHistory(view, url, isReload);
            if (view != getBridge().getWebView()) return;
            if (isWatchUrl(url)) {
                playerNavigationActive = true;
            } else if (isAppOrigin(url)) {
                playerNavigationActive = false;
            }
        }
    }

    private final class PlayerWebChromeClient extends BridgeWebChromeClient {
        PlayerWebChromeClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
            if (!(popupWebViews.contains(view) || isPlayerContext(view))) {
                return super.onCreateWindow(view, isDialog, isUserGesture, resultMsg);
            }
            if (resultMsg == null) {
                Log.e("Cinider", "Popup request did not include a result message");
                return true;
            }
            requestPermission("This page wants to open a popup.", () -> openPopup(resultMsg));
            return true;
        }

        @Override
        public void onCloseWindow(WebView window) {
            if (popupWebViews.contains(window)) {
                closePopup(window);
            } else {
                super.onCloseWindow(window);
            }
        }
    }

    private static final class PendingPermission {
        final String message;
        final Runnable onAllow;

        PendingPermission(String message, Runnable onAllow) {
            this.message = message;
            this.onAllow = onAllow;
        }
    }
}
