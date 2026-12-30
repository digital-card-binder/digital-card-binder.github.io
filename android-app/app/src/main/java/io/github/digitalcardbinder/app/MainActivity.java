package io.github.digitalcardbinder.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.IntentSender;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.provider.MediaStore;
import android.os.Build;
import android.os.Environment;
import android.util.Base64;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.core.content.FileProvider;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;
import java.util.List;

public class MainActivity extends Activity {
    private static final String HOME_URL = "https://digital-card-binder.github.io/";
    private static final String HOME_HOST = "digital-card-binder.github.io";
    private static final String FIREBASE_AUTH_HOST = "pokemon-dex-40e92.firebaseapp.com";
    private static final String FIREBASE_WEB_HOST = "pokemon-dex-40e92.web.app";
    private static final String FIREBASE_JS_VERSION = "12.16.0";
    private static final String SHEETS_SCOPE =
            "https://www.googleapis.com/auth/spreadsheets";
    private static final int SHEETS_AUTH_REQUEST_CODE = 4108;
    private static final int FILE_CHOOSER_REQUEST_CODE = 4109;
    private static final int LOCATION_PERMISSION_REQUEST_CODE = 4110;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private WebView webView;
    private CredentialManager credentialManager;
    private ValueCallback<Uri[]> fileChooserCallback;
    private Uri cameraCaptureUri;
    private File cameraCaptureFile;
    private GeolocationPermissions.Callback pendingGeolocationCallback;
    private String pendingGeolocationOrigin;
    private boolean signInInProgress = false;
    private boolean sheetsAuthorizationInProgress = false;
    private OutputStream pendingDownloadOutput;
    private Uri pendingDownloadUri;
    private File pendingDownloadFile;
    private String pendingDownloadName;
    private String pendingDownloadMime;
    private Uri lastDownloadedUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            createApp(savedInstanceState);
        } catch (Throwable error) {
            showFatalError(error);
        }
    }

    private void createApp(Bundle savedInstanceState) {
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        credentialManager = CredentialManager.create(this);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        applySafeAreaInsets(root);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.WHITE);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // WebView needs both Android runtime permission and explicit origin approval
        // before the radar's navigator.geolocation can obtain the user's position.
        settings.setGeolocationEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setLoadWithOverviewMode(false);
        settings.setUseWideViewPort(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new NativeAuthBridge(), "DigitalCardBinderApp");

        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgress(0);

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        root.addView(progress, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                6));

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                progress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(
                    String origin, GeolocationPermissions.Callback callback) {
                handleWebGeolocationRequest(origin, callback);
            }

            @Override
            public void onGeolocationPermissionsHidePrompt() {
                // A web page can navigate away while a system permission dialog is open.
                completeGeolocationRequest(false);
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams) {
                if (fileChooserCallback != null) {
                    fileChooserCallback.onReceiveValue(null);
                }
                fileChooserCallback = filePathCallback;

                try {
                    clearPendingCameraCapture(true);
                    Intent pickerIntent = fileChooserParams.createIntent();
                    pickerIntent.addCategory(Intent.CATEGORY_OPENABLE);

                    if (fileChooserAcceptsImage(fileChooserParams)
                            && fileChooserParams.isCaptureEnabled()) {
                        Intent cameraIntent = createCameraCaptureIntent();
                        if (cameraIntent.resolveActivity(getPackageManager()) != null) {
                            startActivityForResult(cameraIntent, FILE_CHOOSER_REQUEST_CODE);
                            return true;
                        }
                        clearPendingCameraCapture(true);
                    }

                    startActivityForResult(pickerIntent, FILE_CHOOSER_REQUEST_CODE);
                    return true;
                } catch (Throwable error) {
                    clearPendingCameraCapture(true);
                    fileChooserCallback = null;
                    Toast.makeText(
                            MainActivity.this,
                            "카메라 또는 이미지 선택 화면을 열지 못했습니다.",
                            Toast.LENGTH_LONG)
                            .show();
                    return false;
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                return handleUrl(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                CookieManager.getInstance().flush();
                if (url != null && url.startsWith(HOME_URL)) {
                    installNativeLoginBridge(view);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    view.loadDataWithBaseURL(
                            HOME_URL,
                            "<html><body style='font-family:sans-serif;padding:32px'><h2>디지털 카드 바인더</h2><p>사이트를 불러오지 못했습니다.</p><p>인터넷 연결을 확인한 뒤 앱을 다시 열어주세요.</p></body></html>",
                            "text/html",
                            "UTF-8",
                            null);
                }
            }
        });

        setContentView(root);

        if (savedInstanceState != null && webView.restoreState(savedInstanceState) != null) {
            return;
        }
        webView.loadUrl(freshHomeUrl());
    }

    private boolean hasForegroundLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isTrustedGeolocationOrigin(String origin) {
        if (origin == null || !isTrustedWebPage()) return false;
        try {
            Uri uri = Uri.parse(origin);
            return "https".equalsIgnoreCase(uri.getScheme())
                    && HOME_HOST.equalsIgnoreCase(uri.getHost())
                    && (uri.getPort() == -1 || uri.getPort() == 443);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void handleWebGeolocationRequest(
            String origin, GeolocationPermissions.Callback callback) {
        if (callback == null) return;
        if (!isTrustedGeolocationOrigin(origin)) {
            callback.invoke(origin, false, false);
            return;
        }

        if (pendingGeolocationCallback != null) {
            completeGeolocationRequest(false);
        }

        // Re-evaluate the operating-system permission on every request rather
        // than storing a permanent WebView grant that could outlive revocation.
        if (hasForegroundLocationPermission()) {
            callback.invoke(origin, true, false);
            return;
        }

        pendingGeolocationOrigin = origin;
        pendingGeolocationCallback = callback;
        try {
            // Request both so Android 12+ can offer precise or approximate location.
            // There is no need to ask for background location.
            requestPermissions(new String[]{
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
            }, LOCATION_PERMISSION_REQUEST_CODE);
        } catch (Throwable ignored) {
            completeGeolocationRequest(false);
        }
    }

    private void completeGeolocationRequest(boolean granted) {
        GeolocationPermissions.Callback callback = pendingGeolocationCallback;
        String origin = pendingGeolocationOrigin;
        pendingGeolocationCallback = null;
        pendingGeolocationOrigin = null;
        if (callback != null && origin != null) {
            callback.invoke(origin, granted && isTrustedGeolocationOrigin(origin), false);
        }
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == LOCATION_PERMISSION_REQUEST_CODE) {
            // Accept either fine or approximate permission, but only if the OS
            // actually grants foreground location to this package.
            completeGeolocationRequest(hasForegroundLocationPermission());
        }
    }

    private boolean fileChooserAcceptsImage(WebChromeClient.FileChooserParams params) {
        String[] acceptTypes = params == null ? null : params.getAcceptTypes();
        if (acceptTypes == null || acceptTypes.length == 0) return false;
        for (String acceptType : acceptTypes) {
            if (acceptType == null) continue;
            String normalized = acceptType.trim().toLowerCase();
            if (normalized.contains("image/") || "*/*".equals(normalized)) return true;
        }
        return false;
    }

    private Intent createCameraCaptureIntent() throws IOException {
        File directory = getExternalCacheDir();
        if (directory == null) directory = getCacheDir();
        File output = File.createTempFile("binder-camera-", ".jpg", directory);
        Uri outputUri = FileProvider.getUriForFile(
                this,
                getPackageName() + ".fileprovider",
                output);

        cameraCaptureFile = output;
        cameraCaptureUri = outputUri;

        Intent cameraIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        cameraIntent.putExtra(MediaStore.EXTRA_OUTPUT, outputUri);
        cameraIntent.setClipData(ClipData.newRawUri("binder-camera-output", outputUri));
        cameraIntent.addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        return cameraIntent;
    }

    private void clearPendingCameraCapture(boolean deleteFile) {
        cameraCaptureUri = null;
        if (deleteFile && cameraCaptureFile != null && cameraCaptureFile.exists()) {
            // Cache cleanup is best-effort. A failed delete is harmless.
            //noinspection ResultOfMethodCallIgnored
            cameraCaptureFile.delete();
        }
        cameraCaptureFile = null;
    }

    private String freshHomeUrl() {
        return HOME_URL + "?native=android&launch=" + System.currentTimeMillis();
    }

    private void installNativeLoginBridge(WebView view) {
        String script =
                "(function(){" +
                "window.POKEMON_DEX_ANDROID_APP=true;" +
                "window.DigitalCardBinderNativeSignIn=function(){" +
                "if(typeof DigitalCardBinderApp!=='undefined'&&DigitalCardBinderApp.startGoogleSignIn){DigitalCardBinderApp.startGoogleSignIn();return true;}" +
                "return false;" +
                "};" +
                "window.DigitalCardBinderNativeSheetsAuthorization=function(){" +
                "if(typeof DigitalCardBinderApp!=='undefined'&&DigitalCardBinderApp.startSheetsAuthorization){DigitalCardBinderApp.startSheetsAuthorization();return true;}" +
                "return false;" +
                "};" +
                "if(window.__digitalCardBinderNativeAuthInstalled)return;" +
                "window.__digitalCardBinderNativeAuthInstalled=true;" +
                "document.addEventListener('click',function(event){" +
                "var target=event.target;" +
                "if(!target||!target.closest)return;" +
                "var button=target.closest('#firebase-login,#dashboard-login-cta,[data-google-login],[data-auth-login],button,a');" +
                "if(!button)return;" +
                "var text=(button.textContent||'').replace(/\\s+/g,' ').trim();" +
                "var known=button.matches('#firebase-login,#dashboard-login-cta,[data-google-login],[data-auth-login]')||/Google 로그인|내 도감 로그인/.test(text);" +
                "if(!known)return;" +
                "if(typeof DigitalCardBinderApp==='undefined'||!DigitalCardBinderApp.startGoogleSignIn)return;" +
                "event.preventDefault();" +
                "event.stopPropagation();" +
                "if(event.stopImmediatePropagation)event.stopImmediatePropagation();" +
                "DigitalCardBinderApp.startGoogleSignIn();" +
                "},true);" +
                "})();";
        view.evaluateJavascript(script, null);
    }

    public final class NativeAuthBridge {
        @JavascriptInterface
        public synchronized String beginDownloadedFile(String fileName, String mimeType) {
            try {
                closePendingDownload(false);
                pendingDownloadName = sanitizeDownloadName(fileName);
                pendingDownloadMime = mimeType == null || mimeType.trim().isEmpty()
                        ? "application/octet-stream" : mimeType.trim();
                File directory = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (directory == null || (!directory.exists() && !directory.mkdirs())) return "error";
                pendingDownloadFile = File.createTempFile("binder-gif-", ".part", directory);
                pendingDownloadOutput = new FileOutputStream(pendingDownloadFile);
                return "ready";
            } catch (Throwable error) {
                closePendingDownload(false);
                return "error";
            }
        }

        @JavascriptInterface
        public synchronized String appendDownloadedFile(String base64Chunk) {
            try {
                if (pendingDownloadOutput == null || base64Chunk == null) return "error";
                pendingDownloadOutput.write(Base64.decode(base64Chunk, Base64.DEFAULT));
                return "ok";
            } catch (Throwable error) {
                closePendingDownload(false);
                return "error";
            }
        }

        @JavascriptInterface
        public synchronized String finishDownloadedFile() {
            try {
                if (pendingDownloadOutput == null) return "error";
                pendingDownloadOutput.flush();
                pendingDownloadOutput.close();
                pendingDownloadOutput = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && pendingDownloadUri != null) {
                    ContentValues ready = new ContentValues();
                    ready.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(pendingDownloadUri, ready, null, null);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, pendingDownloadName);
                    values.put(MediaStore.Downloads.MIME_TYPE, pendingDownloadMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/Digital Card Binder");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(
                            MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IOException("다운로드 폴더를 열 수 없습니다.");
                    try (OutputStream output = getContentResolver().openOutputStream(uri);
                         java.io.InputStream input = new java.io.FileInputStream(pendingDownloadFile)) {
                        if (output == null) throw new IOException("다운로드 파일을 열 수 없습니다.");
                        byte[] buffer = new byte[8192];
                        int count;
                        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                    } catch (Throwable error) {
                        getContentResolver().delete(uri, null, null);
                        throw error;
                    }
                    ContentValues ready = new ContentValues();
                    ready.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, ready, null, null);
                    lastDownloadedUri = uri;
                } else {
                    File directory = Environment.getExternalStoragePublicDirectory(
                            Environment.DIRECTORY_DOWNLOADS);
                    if (!directory.exists() && !directory.mkdirs()) throw new IOException("다운로드 폴더를 만들 수 없습니다.");
                    try (OutputStream output = new FileOutputStream(new File(directory, pendingDownloadName));
                         java.io.InputStream input = new java.io.FileInputStream(pendingDownloadFile)) {
                        byte[] buffer = new byte[8192];
                        int count;
                        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                    }
                }
                if (pendingDownloadFile != null) pendingDownloadFile.delete();
                pendingDownloadUri = null;
                pendingDownloadFile = null;
                pendingDownloadName = null;
                pendingDownloadMime = null;
                return "saved";
            } catch (Throwable error) {
                closePendingDownload(false);
                return "error";
            }
        }

        @JavascriptInterface
        public boolean openLastDownloadedFile() {
            try {
                if (lastDownloadedUri == null) return false;
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(lastDownloadedUri, "image/gif");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(intent, "GIF 열기"));
                return true;
            } catch (Throwable error) {
                return false;
            }
        }

        @JavascriptInterface
        public String saveDownloadedFile(String fileName, String mimeType, String base64) {
            try {
                if (!isTrustedWebPage() || base64 == null || base64.length() == 0) return "error";
                String safeName = sanitizeDownloadName(fileName);
                String safeMime = mimeType == null || mimeType.trim().isEmpty()
                        ? "application/octet-stream" : mimeType.trim();
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (bytes.length == 0) return "error";
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/Digital Card Binder");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(
                            MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) return "error";
                    try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                        if (output == null) throw new IOException("다운로드 파일을 열 수 없습니다.");
                        output.write(bytes);
                    } catch (Throwable error) {
                        getContentResolver().delete(uri, null, null);
                        throw error;
                    }
                    ContentValues ready = new ContentValues();
                    ready.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, ready, null, null);
                    return "saved";
                }
                File directory = Environment.getExternalStoragePublicDirectory(
                        Environment.DIRECTORY_DOWNLOADS);
                if (!directory.exists() && !directory.mkdirs()) return "error";
                try (FileOutputStream output = new FileOutputStream(new File(directory, safeName))) {
                    output.write(bytes);
                }
                return "saved";
            } catch (Throwable error) {
                return "error";
            }
        }

        private String sanitizeDownloadName(String value) {
            String name = value == null ? "binder.gif" : value.trim();
            name = name.replaceAll("[\\\\/:*?\"<>|\\u0000-\\u001F]", "_");
            if (name.isEmpty()) name = "binder.gif";
            if (!name.toLowerCase().endsWith(".gif")) name += ".gif";
            return name.length() > 120 ? name.substring(0, 116) + ".gif" : name;
        }

        private void closePendingDownload(boolean keepFile) {
            try {
                if (pendingDownloadOutput != null) pendingDownloadOutput.close();
            } catch (Throwable ignored) {
                // Cleanup must not mask the original download error.
            }
            pendingDownloadOutput = null;
            if (!keepFile && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && pendingDownloadUri != null) {
                try { getContentResolver().delete(pendingDownloadUri, null, null); }
                catch (Throwable ignored) { }
            }
            if (!keepFile && pendingDownloadFile != null) pendingDownloadFile.delete();
            pendingDownloadUri = null;
            pendingDownloadFile = null;
            pendingDownloadName = null;
            pendingDownloadMime = null;
        }

        @JavascriptInterface
        public void startGoogleSignIn() {
            runOnUiThread(() -> beginGoogleSignIn(true));
        }

        @JavascriptInterface
        public void startSheetsAuthorization() {
            runOnUiThread(MainActivity.this::beginSheetsAuthorization);
        }

        @JavascriptInterface
        public void startPrint(String jobName, boolean landscape) {
            runOnUiThread(() -> beginWebPrint(jobName, landscape));
        }

        @JavascriptInterface
        public long getVersionCode() {
            try {
                PackageInfo installed = getPackageManager().getPackageInfo(getPackageName(), 0);
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                        ? installed.getLongVersionCode()
                        : installed.versionCode;
            } catch (PackageManager.NameNotFoundException ignored) {
                return 0L;
            }
        }

        @JavascriptInterface
        public String getVersionName() {
            try {
                PackageInfo installed = getPackageManager().getPackageInfo(getPackageName(), 0);
                return installed.versionName == null ? "" : installed.versionName;
            } catch (PackageManager.NameNotFoundException ignored) {
                return "";
            }
        }
    }

    private void beginWebPrint(String requestedJobName, boolean landscape) {
        if (webView == null || !isTrustedWebPage()) {
            Toast.makeText(
                    this,
                    "안전한 바인더 스튜디오 페이지에서만 인쇄할 수 있습니다.",
                    Toast.LENGTH_SHORT)
                    .show();
            return;
        }

        PrintManager printManager = (PrintManager) getSystemService(PRINT_SERVICE);
        if (printManager == null) {
            Toast.makeText(this, "이 기기에서 인쇄 서비스를 사용할 수 없습니다.", Toast.LENGTH_LONG)
                    .show();
            return;
        }

        String jobName = requestedJobName == null ? "" : requestedJobName.trim();
        if (jobName.isBlank()) jobName = "디지털 카드 바인더";
        if (jobName.length() > 80) jobName = jobName.substring(0, 80);

        PrintAttributes.MediaSize mediaSize = landscape
                ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                : PrintAttributes.MediaSize.ISO_A4.asPortrait();

        PrintAttributes attributes = new PrintAttributes.Builder()
                .setMediaSize(mediaSize)
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .build();

        try {
            PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(jobName);
            printManager.print(jobName, adapter, attributes);
        } catch (Throwable error) {
            Toast.makeText(
                    this,
                    "인쇄 화면을 열지 못했습니다.\n" + error.getClass().getSimpleName(),
                    Toast.LENGTH_LONG)
                    .show();
        }
    }

    private void beginGoogleSignIn(boolean authorizedOnly) {
        if (signInInProgress || credentialManager == null) return;
        signInInProgress = true;

        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(authorizedOnly)
                .setServerClientId(getString(R.string.default_web_client_id))
                .build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build();

        credentialManager.getCredentialAsync(
                this,
                request,
                new CancellationSignal(),
                command -> mainHandler.post(command),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(@NonNull GetCredentialResponse result) {
                        signInInProgress = false;
                        handleCredential(result.getCredential());
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException error) {
                        signInInProgress = false;

                        if (error instanceof GetCredentialCancellationException) {
                            return;
                        }

                        if (authorizedOnly && error instanceof NoCredentialException) {
                            beginGoogleSignIn(false);
                            return;
                        }

                        if (authorizedOnly) {
                            beginGoogleSignIn(false);
                            return;
                        }

                        showLoginError(error);
                    }
                });
    }

    private void handleCredential(Credential credential) {
        try {
            if (credential instanceof CustomCredential customCredential
                    && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(customCredential.getType())) {
                GoogleIdTokenCredential googleCredential =
                        GoogleIdTokenCredential.createFrom(customCredential.getData());
                signIntoWebWithGoogleIdToken(googleCredential.getIdToken());
                return;
            }

            showLoginError(new IllegalStateException("지원되지 않는 Google 로그인 응답입니다."));
        } catch (Throwable error) {
            showLoginError(error);
        }
    }

    private void signIntoWebWithGoogleIdToken(String idToken) {
        if (webView == null || idToken == null || idToken.isBlank()) {
            showLoginError(new IllegalStateException("Google 로그인 토큰을 확인하지 못했습니다."));
            return;
        }

        String token = JSONObject.quote(idToken);
        String script =
                "(async function(){try{" +
                "var cfg=window.POKEMON_DEX_FIREBASE;" +
                "if(!cfg||!cfg.config)throw new Error('Firebase 설정을 찾지 못했습니다.');" +
                "var appModule=await import('https://www.gstatic.com/firebasejs/" + FIREBASE_JS_VERSION + "/firebase-app.js');" +
                "var authModule=await import('https://www.gstatic.com/firebasejs/" + FIREBASE_JS_VERSION + "/firebase-auth.js');" +
                "var app=appModule.getApps().length?appModule.getApp():appModule.initializeApp(cfg.config);" +
                "var auth=authModule.getAuth(app);" +
                "await authModule.setPersistence(auth,authModule.browserLocalPersistence);" +
                "var credential=authModule.GoogleAuthProvider.credential(" + token + ");" +
                "await authModule.signInWithCredential(auth,credential);" +
                "window.location.reload();" +
                "}catch(error){" +
                "console.error('Android Google 로그인 오류',error);" +
                "alert('Google 로그인에 실패했습니다.\\n'+(error&&error.message?error.message:error));" +
                "}})();";

        webView.evaluateJavascript(script, null);
    }

    private void beginSheetsAuthorization() {
        if (sheetsAuthorizationInProgress) return;

        if (!isTrustedWebPage()) {
            deliverSheetsAuthorizationError(
                    "native/untrusted-origin",
                    "안전한 앱 페이지에서만 Sheets 연결을 사용할 수 있습니다.");
            return;
        }

        sheetsAuthorizationInProgress = true;
        List<Scope> requestedScopes =
                Collections.singletonList(new Scope(SHEETS_SCOPE));
        AuthorizationRequest request = AuthorizationRequest.builder()
                .setRequestedScopes(requestedScopes)
                .build();

        Identity.getAuthorizationClient(this)
                .authorize(request)
                .addOnSuccessListener(result -> {
                    if (result.hasResolution()) {
                        if (result.getPendingIntent() == null) {
                            deliverSheetsAuthorizationError(
                                    "native/missing-resolution",
                                    "Google Sheets 권한 화면을 열지 못했습니다.");
                            return;
                        }

                        try {
                            startIntentSenderForResult(
                                    result.getPendingIntent().getIntentSender(),
                                    SHEETS_AUTH_REQUEST_CODE,
                                    null,
                                    0,
                                    0,
                                    0);
                        } catch (IntentSender.SendIntentException error) {
                            deliverSheetsAuthorizationFailure(error);
                        }
                        return;
                    }

                    deliverSheetsAuthorizationResult(result);
                })
                .addOnFailureListener(this::deliverSheetsAuthorizationFailure);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            ValueCallback<Uri[]> callback = fileChooserCallback;
            fileChooserCallback = null;
            Uri[] result = null;
            boolean usedCamera = false;

            if (resultCode == RESULT_OK) {
                boolean pickerReturnedUri = data != null
                        && (data.getData() != null || data.getClipData() != null);
                if (!pickerReturnedUri && cameraCaptureUri != null) {
                    result = new Uri[] { cameraCaptureUri };
                    usedCamera = true;
                } else {
                    result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                }
            }

            if (usedCamera) {
                cameraCaptureUri = null;
                cameraCaptureFile = null;
            } else {
                clearPendingCameraCapture(true);
            }

            if (callback != null) callback.onReceiveValue(result);
            return;
        }

        if (requestCode != SHEETS_AUTH_REQUEST_CODE) return;

        if (resultCode != RESULT_OK || data == null) {
            deliverSheetsAuthorizationError(
                    "native/cancelled",
                    "Google Sheets 권한 연결을 취소했습니다.");
            return;
        }

        try {
            AuthorizationResult result = Identity.getAuthorizationClient(this)
                    .getAuthorizationResultFromIntent(data);
            deliverSheetsAuthorizationResult(result);
        } catch (ApiException error) {
            deliverSheetsAuthorizationFailure(error);
        }
    }

    private void deliverSheetsAuthorizationResult(AuthorizationResult result) {
        if (result == null || result.getAccessToken() == null
                || result.getAccessToken().isBlank()) {
            deliverSheetsAuthorizationError(
                    "native/missing-token",
                    "Google Sheets 접근 토큰을 받지 못했습니다.");
            return;
        }

        List<String> grantedScopes = result.getGrantedScopes();
        if (grantedScopes == null || !grantedScopes.contains(SHEETS_SCOPE)) {
            deliverSheetsAuthorizationError(
                    "native/missing-scope",
                    "Google Sheets 권한이 허용되지 않았습니다.");
            return;
        }

        sheetsAuthorizationInProgress = false;
        deliverSheetsAuthorizationPayload(
                "{ok:true,accessToken:" + JSONObject.quote(result.getAccessToken()) + "}");
    }

    private void deliverSheetsAuthorizationFailure(Throwable error) {
        String message = "Google Sheets 권한 연결에 실패했습니다.";
        if (error != null && error.getMessage() != null
                && !error.getMessage().isBlank()) {
            message += "\n" + error.getMessage();
        }
        deliverSheetsAuthorizationError("native/authorization-failed", message);
    }

    private void deliverSheetsAuthorizationError(String code, String message) {
        sheetsAuthorizationInProgress = false;
        deliverSheetsAuthorizationPayload(
                "{ok:false,code:" + JSONObject.quote(code)
                        + ",message:" + JSONObject.quote(message) + "}");
    }

    private void deliverSheetsAuthorizationPayload(String payload) {
        if (webView == null || !isTrustedWebPage()) return;

        String script =
                "(function(){" +
                "var callback=window.PokemonDexOwnerSheetsNativeResult;" +
                "if(typeof callback==='function')callback(" + payload + ");" +
                "})();";
        webView.evaluateJavascript(script, null);
    }

    private boolean isTrustedWebPage() {
        if (webView == null || webView.getUrl() == null) return false;

        try {
            Uri current = Uri.parse(webView.getUrl());
            return "https".equalsIgnoreCase(current.getScheme())
                    && HOME_HOST.equalsIgnoreCase(current.getHost());
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void showLoginError(Throwable error) {
        String detail = error == null ? "알 수 없는 오류" : error.getClass().getSimpleName();
        if (error != null && error.getMessage() != null && !error.getMessage().isBlank()) {
            detail += ": " + error.getMessage();
        }
        Toast.makeText(this, "Google 로그인에 실패했습니다.\n" + detail, Toast.LENGTH_LONG).show();
    }

    private void applySafeAreaInsets(View root) {
        root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            int left;
            int top;
            int right;
            int bottom;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets safeInsets = windowInsets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                left = safeInsets.left;
                top = safeInsets.top;
                right = safeInsets.right;
                bottom = safeInsets.bottom;
            } else {
                left = windowInsets.getSystemWindowInsetLeft();
                top = windowInsets.getSystemWindowInsetTop();
                right = windowInsets.getSystemWindowInsetRight();
                bottom = windowInsets.getSystemWindowInsetBottom();
            }

            view.setPadding(left, top, right, bottom);
            return windowInsets;
        });
        root.requestApplyInsets();
    }

    private boolean isGoogleOrFirebaseAuthHost(String host) {
        if (host == null) return false;
        String normalized = host.toLowerCase();
        return normalized.equals("accounts.google.com")
                || normalized.equals(FIREBASE_AUTH_HOST)
                || normalized.equals(FIREBASE_WEB_HOST)
                || normalized.endsWith(".accounts.google.com");
    }

    private boolean handleUrl(Uri uri) {
        String scheme = uri.getScheme();
        String host = uri.getHost();

        if (scheme == null) return false;

        if (("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                && HOME_HOST.equalsIgnoreCase(host)) {
            return false;
        }

        if (("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                && isGoogleOrFirebaseAuthHost(host)) {
            if (webView != null) webView.stopLoading();
            beginGoogleSignIn(true);
            return true;
        }

        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private void showFatalError(Throwable error) {
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);

        TextView message = new TextView(this);
        message.setTextColor(Color.rgb(30, 30, 30));
        message.setBackgroundColor(Color.WHITE);
        message.setTextSize(16);
        message.setGravity(Gravity.CENTER);
        message.setPadding(48, 48, 48, 48);
        applySafeAreaInsets(message);

        String detail = error.getClass().getSimpleName();
        if (error.getMessage() != null && !error.getMessage().isBlank()) {
            detail += "\n" + error.getMessage();
        }
        message.setText("디지털 카드 바인더 앱을 시작하지 못했습니다.\n\n오류 화면을 캡처해서 알려주세요.\n\n" + detail);
        setContentView(message);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) {
            webView.saveState(outState);
        }
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        completeGeolocationRequest(false);
        if (fileChooserCallback != null) {
            fileChooserCallback.onReceiveValue(null);
            fileChooserCallback = null;
        }
        clearPendingCameraCapture(true);
        if (webView != null) {
            webView.removeJavascriptInterface("DigitalCardBinderApp");
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
