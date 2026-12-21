package com.testmaker.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Updates the app from its GitHub releases: tells the app its own version,
 * downloads a new APK, checks it is a newer Test Maker, and hands it to
 * Android's installer (the user always confirms the install there).
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final String UPDATE_FILE = "updates/test-maker-update.apk";

    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            PackageInfo info = packageInfo();
            JSObject result = new JSObject();
            result.put("versionName", info.versionName);
            result.put("versionCode", versionCode(info));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read the app version.", error);
        }
    }

    /** Android 8+ asks once whether this app may install apps. */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void download(PluginCall call) {
        String address = call.getString("url");
        if (address == null || !address.startsWith("https://")) {
            call.reject("Bad download address.");
            return;
        }
        call.setKeepAlive(true);
        new Thread(() -> {
            File target = new File(getContext().getCacheDir(), UPDATE_FILE);
            HttpURLConnection connection = null;
            try {
                File folder = target.getParentFile();
                if (folder != null && !folder.exists() && !folder.mkdirs()) throw new Exception("No folder for the download.");
                URL url = new URL(address);
                // GitHub sends release files from another https host: follow up to 5 redirects.
                for (int hop = 0; hop < 5; hop++) {
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(20000);
                    connection.setReadTimeout(30000);
                    connection.setRequestProperty("Accept", "application/octet-stream");
                    int status = connection.getResponseCode();
                    if (status >= 300 && status < 400) {
                        String next = connection.getHeaderField("Location");
                        connection.disconnect();
                        if (next == null || !next.startsWith("https://")) throw new Exception("Bad redirect.");
                        url = new URL(next);
                        continue;
                    }
                    if (status != 200) throw new Exception("Download failed (" + status + ").");
                    break;
                }
                long total = connection.getContentLengthLong();
                long received = 0;
                long lastReport = 0;
                try (InputStream input = connection.getInputStream(); OutputStream output = new FileOutputStream(target)) {
                    byte[] buffer = new byte[64 * 1024];
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        output.write(buffer, 0, read);
                        received += read;
                        if (received - lastReport > 128 * 1024 || received == total) {
                            lastReport = received;
                            JSObject progress = new JSObject();
                            progress.put("received", received);
                            progress.put("total", total);
                            notifyListeners("downloadProgress", progress);
                        }
                    }
                }
                checkDownloadedApk(target);
                JSObject result = new JSObject();
                result.put("size", target.length());
                call.resolve(result);
            } catch (Exception error) {
                target.delete();
                call.reject(error.getMessage() == null ? "Download failed." : error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
                call.setKeepAlive(false);
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        File apk = new File(getContext().getCacheDir(), UPDATE_FILE);
        try {
            checkDownloadedApk(apk);
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".updates", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage() == null ? "Could not open the installer." : error.getMessage());
        }
    }

    /** Only a newer Test Maker is ever handed to the installer. */
    private void checkDownloadedApk(File apk) throws Exception {
        if (!apk.exists() || apk.length() == 0) throw new Exception("The update file is missing.");
        PackageManager manager = getContext().getPackageManager();
        PackageInfo update = manager.getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        if (update == null) throw new Exception("The downloaded file is not an app.");
        if (!getContext().getPackageName().equals(update.packageName)) throw new Exception("The downloaded app is not Test Maker.");
        if (versionCode(update) <= versionCode(packageInfo())) throw new Exception("The downloaded version is not newer.");
    }

    private PackageInfo packageInfo() throws PackageManager.NameNotFoundException {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
    }

    @SuppressWarnings("deprecation")
    private static long versionCode(PackageInfo info) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? info.getLongVersionCode() : info.versionCode;
    }
}
