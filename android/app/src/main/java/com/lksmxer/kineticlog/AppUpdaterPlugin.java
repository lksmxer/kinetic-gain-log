package com.lksmxer.kineticlog;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.plugin.WebView;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final String TAG = "KineticAppUpdater";
    private static final String PREFS_NAME = "KineticUpdater";
    private static final String KEY_PENDING_PATH = "pendingPath";
    private static final String KEY_CONFIRMED_PATH = "confirmedPath";
    private static final String KEY_STAGED_PATH = "stagedPath";
    private static final String KEY_STAGED_VERSION = "stagedVersion";
    private static final String KEY_BOOT_ATTEMPTS = "bootAttempts";
    private static final String KEY_BINARY_VERSION_CODE = "binaryVersionCode";

    private static final String ALLOWED_HOST = "lksmxer.github.io";
    private static final String OTA_DIR_NAME = "ota";
    private static final String TEMP_ZIP_NAME = "ota-download.zip";
    private static final long MAX_ZIP_BYTES = 25L * 1024L * 1024L;
    private static final long MAX_UNZIPPED_BYTES = 50L * 1024L * 1024L;
    private static final int MAX_REDIRECTS = 3;
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 30000;
    private static final Pattern VERSION_PATTERN = Pattern.compile("^[0-9A-Za-z._-]+$");
    private static final Pattern SHA256_PATTERN = Pattern.compile("^[0-9a-fA-F]{64}$");

    private final AtomicBoolean downloading = new AtomicBoolean(false);
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    /**
     * Runs before BridgeActivity.onCreate so a broken OTA bundle or newly installed APK
     * cleanly resets CapWebViewSettings before Capacitor boots the WebView.
     */
    public static void checkBootRollback(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Activity.MODE_PRIVATE);
        SharedPreferences webPrefs = context.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
        File otaRoot = new File(context.getFilesDir(), OTA_DIR_NAME);

        long currentVersionCode = getPackageVersionCode(context);
        long storedVersionCode = prefs.getLong(KEY_BINARY_VERSION_CODE, -1L);
        if (storedVersionCode != currentVersionCode) {
            prefs
                .edit()
                .remove(KEY_PENDING_PATH)
                .remove(KEY_CONFIRMED_PATH)
                .remove(KEY_STAGED_PATH)
                .remove(KEY_STAGED_VERSION)
                .remove(KEY_BOOT_ATTEMPTS)
                .putLong(KEY_BINARY_VERSION_CODE, currentVersionCode)
                .commit();
            deleteRecursively(otaRoot);
            return;
        }

        String activePath = webPrefs.getString(WebView.CAP_SERVER_PATH, null);
        String confirmedPath = prefs.getString(KEY_CONFIRMED_PATH, null);
        String pendingPath = prefs.getString(KEY_PENDING_PATH, null);

        if (activePath != null && !activePath.isEmpty() && !hasIndexHtml(activePath)) {
            revertToConfirmedOrAssets(webPrefs, confirmedPath, activePath);
            if (activePath.equals(pendingPath)) {
                prefs.edit().remove(KEY_PENDING_PATH).remove(KEY_BOOT_ATTEMPTS).commit();
                deleteRecursively(new File(pendingPath));
            }
            return;
        }

        if (pendingPath != null && pendingPath.equals(activePath)) {
            int attempts = prefs.getInt(KEY_BOOT_ATTEMPTS, 0) + 1;
            if (attempts >= 2) {
                Log.w(TAG, "OTA bundle failed to confirm after " + attempts + " boots; rolling back.");
                revertToConfirmedOrAssets(webPrefs, confirmedPath, pendingPath);
                prefs.edit().remove(KEY_PENDING_PATH).remove(KEY_BOOT_ATTEMPTS).commit();
                deleteRecursively(new File(pendingPath));
            } else {
                prefs.edit().putInt(KEY_BOOT_ATTEMPTS, attempts).commit();
            }
        }
    }

    @PluginMethod
    public void getBundleInfo(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Activity.MODE_PRIVATE);
        File otaRoot = new File(context.getFilesDir(), OTA_DIR_NAME);
        String activePath = getBridge().getServerBasePath();
        String stagedPath = prefs.getString(KEY_STAGED_PATH, null);
        String stagedVersion = prefs.getString(KEY_STAGED_VERSION, null);
        boolean hasStaged = stagedPath != null && hasIndexHtml(stagedPath);
        boolean isOtaActive = activePath != null && isInsideDir(otaRoot, new File(activePath));

        JSObject result = new JSObject();
        result.put("activePath", activePath != null ? activePath : "");
        result.put("isOtaActive", isOtaActive);
        result.put("hasStagedUpdate", hasStaged);
        result.put("stagedVersion", hasStaged && stagedVersion != null ? stagedVersion : "");
        result.put("nativeVersionCode", getPackageVersionCode(context));
        result.put("nativeVersionName", getPackageVersionName(context));
        call.resolve(result);
    }

    @PluginMethod
    public void downloadBundle(PluginCall call) {
        String urlString = call.getString("url");
        String expectedSha = call.getString("sha256");
        String version = call.getString("version");
        Long expectedSizeObj = call.getLong("expectedSize");
        long expectedSize = expectedSizeObj != null ? expectedSizeObj : 0L;

        if (!isAllowedHttpsUrl(urlString)) {
            call.reject("Invalid bundle URL.");
            return;
        }
        if (expectedSha == null || !SHA256_PATTERN.matcher(expectedSha).matches()) {
            call.reject("Invalid bundle SHA-256.");
            return;
        }
        if (version == null || !VERSION_PATTERN.matcher(version).matches()) {
            call.reject("Invalid bundle version.");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("An update download is already in progress.");
            return;
        }

        final Context context = getContext().getApplicationContext();
        final String targetUrl = urlString;
        final String normalizedSha = expectedSha.toLowerCase(Locale.US);
        final String targetVersion = version;

        executor.execute(() -> {
            File tempZip = new File(context.getCacheDir(), TEMP_ZIP_NAME);
            File otaRoot = new File(context.getFilesDir(), OTA_DIR_NAME);
            File stagingDir = new File(otaRoot, targetVersion + "-staging");
            File finalDir = new File(otaRoot, targetVersion);

            try {
                byte[] downloadedSha = downloadWithProgress(targetUrl, tempZip, expectedSize);
                byte[] expectedBytes = hexToBytes(normalizedSha);
                if (!MessageDigest.isEqual(downloadedSha, expectedBytes)) {
                    throw new IOException("Bundle checksum mismatch.");
                }

                emitProgress("extracting", 100, tempZip.length(), tempZip.length());

                deleteRecursively(stagingDir);
                if (!stagingDir.mkdirs()) {
                    throw new IOException("Could not create staging directory.");
                }
                extractZipSafely(tempZip, stagingDir);
                if (!hasIndexHtml(stagingDir.getAbsolutePath())) {
                    throw new IOException("Downloaded bundle is missing index.html.");
                }

                deleteRecursively(finalDir);
                if (!stagingDir.renameTo(finalDir)) {
                    throw new IOException("Could not finalize staged bundle.");
                }

                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Activity.MODE_PRIVATE);
                prefs
                    .edit()
                    .putString(KEY_STAGED_PATH, finalDir.getAbsolutePath())
                    .putString(KEY_STAGED_VERSION, targetVersion)
                    .commit();

                JSObject result = new JSObject();
                result.put("version", targetVersion);
                result.put("stagedPath", finalDir.getAbsolutePath());
                call.resolve(result);
            } catch (Exception ex) {
                deleteRecursively(stagingDir);
                call.reject(ex.getMessage() != null ? ex.getMessage() : "Update download failed.");
            } finally {
                if (tempZip.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempZip.delete();
                }
                downloading.set(false);
            }
        });
    }

    @PluginMethod
    public void applyUpdate(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Activity.MODE_PRIVATE);
        SharedPreferences webPrefs = context.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
        String stagedPath = prefs.getString(KEY_STAGED_PATH, null);

        if (stagedPath == null || !hasIndexHtml(stagedPath)) {
            call.reject("No staged update available.");
            return;
        }

        webPrefs.edit().putString(WebView.CAP_SERVER_PATH, stagedPath).commit();
        prefs
            .edit()
            .putString(KEY_PENDING_PATH, stagedPath)
            .putInt(KEY_BOOT_ATTEMPTS, 0)
            .remove(KEY_STAGED_PATH)
            .remove(KEY_STAGED_VERSION)
            .commit();

        JSObject result = new JSObject();
        result.put("applied", true);
        call.resolve(result);

        getBridge().setServerBasePath(stagedPath);
    }

    @PluginMethod
    public void notifyReady(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Activity.MODE_PRIVATE);
        String activePath = getBridge().getServerBasePath();
        String pendingPath = prefs.getString(KEY_PENDING_PATH, null);
        boolean confirmed = false;

        if (pendingPath != null && pendingPath.equals(activePath)) {
            prefs
                .edit()
                .putString(KEY_CONFIRMED_PATH, pendingPath)
                .remove(KEY_PENDING_PATH)
                .putInt(KEY_BOOT_ATTEMPTS, 0)
                .commit();
            confirmed = true;
        }

        String keepConfirmed = prefs.getString(KEY_CONFIRMED_PATH, null);
        String keepStaged = prefs.getString(KEY_STAGED_PATH, null);
        cleanupOldBundles(new File(context.getFilesDir(), OTA_DIR_NAME), activePath, keepConfirmed, keepStaged);

        JSObject result = new JSObject();
        result.put("confirmed", confirmed);
        call.resolve(result);
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private byte[] downloadWithProgress(String startUrl, File dest, long expectedSize) throws Exception {
        String currentUrl = startUrl;
        HttpsURLConnection conn = null;

        for (int hops = 0; hops <= MAX_REDIRECTS; hops++) {
            if (!isAllowedHttpsUrl(currentUrl)) {
                throw new IOException("Blocked redirect to disallowed host.");
            }
            conn = (HttpsURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setRequestProperty("Accept-Encoding", "identity");

            int code = conn.getResponseCode();
            if (
                code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 ||
                code == 308
            ) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("Redirect missing Location header.");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
                continue;
            }

            if (code != HttpURLConnection.HTTP_OK) {
                conn.disconnect();
                throw new IOException("HTTP " + code + " downloading update.");
            }

            long contentLength = conn.getContentLengthLong();
            long totalBytes = contentLength > 0 ? contentLength : Math.max(0L, expectedSize);
            if (contentLength > MAX_ZIP_BYTES) {
                conn.disconnect();
                throw new IOException("Update bundle exceeds maximum size.");
            }

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long bytesRead = 0L;
            int lastPercent = -1;
            long lastEmitMs = 0L;

            emitProgress("downloading", 0, 0L, totalBytes);
            try (
                InputStream in = new BufferedInputStream(conn.getInputStream());
                BufferedOutputStream out = new BufferedOutputStream(new FileOutputStream(dest))
            ) {
                byte[] buffer = new byte[16384];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    bytesRead += read;
                    if (bytesRead > MAX_ZIP_BYTES) {
                        throw new IOException("Update bundle exceeds maximum size.");
                    }
                    digest.update(buffer, 0, read);
                    out.write(buffer, 0, read);

                    int percent = totalBytes > 0 ? (int) Math.min(100L, (bytesRead * 100L) / totalBytes) : 0;
                    long now = System.currentTimeMillis();
                    if (percent >= lastPercent + 2 || now - lastEmitMs >= 100L) {
                        lastPercent = percent;
                        lastEmitMs = now;
                        emitProgress("downloading", percent, bytesRead, totalBytes);
                    }
                }
                out.flush();
            } finally {
                conn.disconnect();
            }

            emitProgress("downloading", 100, bytesRead, Math.max(bytesRead, totalBytes));
            return digest.digest();
        }

        if (conn != null) conn.disconnect();
        throw new IOException("Too many redirects downloading update.");
    }

    private void emitProgress(String phase, int percent, long bytesDownloaded, long totalBytes) {
        JSObject payload = new JSObject();
        payload.put("phase", phase);
        payload.put("percent", percent);
        payload.put("bytesDownloaded", bytesDownloaded);
        payload.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", payload);
    }

    private static void extractZipSafely(File zipFile, File targetDir) throws IOException {
        String canonicalRoot = targetDir.getCanonicalPath() + File.separator;
        long totalUnzipped = 0L;
        byte[] buffer = new byte[16384];

        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName();
                if (name == null || name.isEmpty() || name.contains("..")) {
                    throw new IOException("Invalid entry in update archive.");
                }
                File outFile = new File(targetDir, name);
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalRoot)) {
                    throw new IOException("Blocked unsafe path in update archive.");
                }

                if (entry.isDirectory()) {
                    if (!outFile.isDirectory() && !outFile.mkdirs()) {
                        throw new IOException("Could not create directory in update archive.");
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                        throw new IOException("Could not create parent directory in update archive.");
                    }
                    try (BufferedOutputStream out = new BufferedOutputStream(new FileOutputStream(outFile))) {
                        int read;
                        while ((read = zis.read(buffer)) != -1) {
                            totalUnzipped += read;
                            if (totalUnzipped > MAX_UNZIPPED_BYTES) {
                                throw new IOException("Extracted update exceeds maximum size.");
                            }
                            out.write(buffer, 0, read);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private static boolean isAllowedHttpsUrl(String raw) {
        if (raw == null || raw.isEmpty()) return false;
        try {
            URL url = new URL(raw);
            return "https".equalsIgnoreCase(url.getProtocol()) && ALLOWED_HOST.equalsIgnoreCase(url.getHost());
        } catch (Exception ex) {
            return false;
        }
    }

    private static void revertToConfirmedOrAssets(SharedPreferences webPrefs, String confirmedPath, String badPath) {
        SharedPreferences.Editor editor = webPrefs.edit();
        if (confirmedPath != null && !confirmedPath.equals(badPath) && hasIndexHtml(confirmedPath)) {
            editor.putString(WebView.CAP_SERVER_PATH, confirmedPath);
        } else {
            editor.remove(WebView.CAP_SERVER_PATH);
        }
        editor.commit();
    }

    private static void cleanupOldBundles(File otaRoot, String active, String confirmed, String staged) {
        File[] children = otaRoot.listFiles();
        if (children == null) return;
        for (File child : children) {
            String path = child.getAbsolutePath();
            if (path.equals(active) || path.equals(confirmed) || path.equals(staged)) {
                continue;
            }
            deleteRecursively(child);
        }
    }

    private static boolean hasIndexHtml(String dirPath) {
        return dirPath != null && new File(dirPath, "index.html").isFile();
    }

    private static boolean isInsideDir(File root, File candidate) {
        try {
            String rootCanonical = root.getCanonicalPath() + File.separator;
            return candidate.getCanonicalPath().startsWith(rootCanonical);
        } catch (IOException ex) {
            return false;
        }
    }

    private static void deleteRecursively(File target) {
        if (target == null || !target.exists()) return;
        if (target.isDirectory()) {
            File[] children = target.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursively(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        target.delete();
    }

    private static byte[] hexToBytes(String hex) {
        int len = hex.length();
        byte[] data = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            data[i / 2] = (byte) ((Character.digit(hex.charAt(i), 16) << 4) + Character.digit(hex.charAt(i + 1), 16));
        }
        return data;
    }

    private static long getPackageVersionCode(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            //noinspection deprecation
            return info.versionCode;
        } catch (PackageManager.NameNotFoundException ex) {
            return 0L;
        }
    }

    private static String getPackageVersionName(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return info.versionName != null ? info.versionName : "";
        } catch (PackageManager.NameNotFoundException ex) {
            return "";
        }
    }
}
