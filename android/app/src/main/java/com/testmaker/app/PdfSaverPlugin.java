package com.testmaker.app;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.Manifest;
import android.content.ContentValues;
import android.database.Cursor;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(
    name = "PdfSaver",
    permissions = { @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) }
)
public class PdfSaverPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        // Android 9 and older need the storage permission to write to the shared Downloads folder.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storagePermissionCallback");
            return;
        }
        savePdf(call);
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        savePdf(call);
    }

    private void savePdf(PluginCall call) {
        String encoded = call.getString("base64");
        // PDFs by default; PNG for figures exported from the figure editor.
        String mimeType = "image/png".equals(call.getString("mimeType")) ? "image/png" : "application/pdf";
        String fileName = sanitizeFileName(call.getString("fileName"), mimeType.equals("image/png") ? ".png" : ".pdf");
        if (encoded == null || encoded.isEmpty()) {
            call.reject("PDF data is empty.");
            return;
        }

        try {
            byte[] pdfBytes = Base64.decode(encoded, Base64.DEFAULT);
            String savedLocation;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                savedLocation = saveToDownloads(pdfBytes, fileName, mimeType);
            } else {
                savedLocation = getPermissionState("storage") == PermissionState.GRANTED
                    ? saveToLegacyDownloads(pdfBytes, fileName, mimeType)
                    : saveToAppDownloads(pdfBytes, fileName);
            }
            JSObject result = new JSObject();
            result.put("fileName", fileName);
            result.put("location", savedLocation);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not save PDF: " + exception.getMessage(), exception);
        }
    }

    private String saveToDownloads(byte[] pdfBytes, String fileName, String mimeType) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        Uri downloads = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        String relativePath = Environment.DIRECTORY_DOWNLOADS + "/TestMaker/";
        String temporaryName = fileName + ".pending";

        deleteMatching(resolver, downloads, temporaryName, relativePath);
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, temporaryName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri temporaryUri = resolver.insert(downloads, values);
        if (temporaryUri == null) throw new IllegalStateException("Android could not create the PDF file.");

        try (OutputStream output = resolver.openOutputStream(temporaryUri, "w")) {
            if (output == null) throw new IllegalStateException("Android could not open the PDF file.");
            output.write(pdfBytes);
            output.flush();
        } catch (Exception exception) {
            resolver.delete(temporaryUri, null, null);
            throw exception;
        }

        deleteMatching(resolver, downloads, fileName, relativePath);
        ContentValues finished = new ContentValues();
        finished.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        finished.put(MediaStore.MediaColumns.IS_PENDING, 0);
        if (resolver.update(temporaryUri, finished, null, null) != 1) {
            resolver.delete(temporaryUri, null, null);
            throw new IllegalStateException("Android could not finalize the PDF file.");
        }
        return "Downloads/TestMaker/" + fileName;
    }

    private void deleteMatching(ContentResolver resolver, Uri collection, String fileName, String relativePath) {
        String[] columns = { MediaStore.MediaColumns._ID };
        String selection = MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?";
        String[] selectionArgs = { fileName, relativePath };
        try (Cursor cursor = resolver.query(collection, columns, selection, selectionArgs, null)) {
            if (cursor == null) return;
            while (cursor.moveToNext()) {
                Uri existing = ContentUris.withAppendedId(collection, cursor.getLong(0));
                resolver.delete(existing, null, null);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private String saveToLegacyDownloads(byte[] pdfBytes, String fileName, String mimeType) throws Exception {
        File downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        File directory = new File(downloads, "TestMaker");
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IllegalStateException("Could not create the PDF folder.");
        }
        File output = new File(directory, fileName);
        try (FileOutputStream stream = new FileOutputStream(output, false)) {
            stream.write(pdfBytes);
            stream.flush();
        }
        MediaScannerConnection.scanFile(getContext(), new String[] { output.getAbsolutePath() }, new String[] { mimeType }, null);
        return "Downloads/TestMaker/" + fileName;
    }

    private String saveToAppDownloads(byte[] pdfBytes, String fileName) throws Exception {
        File downloads = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (downloads == null) throw new IllegalStateException("App storage is unavailable.");
        File directory = new File(downloads, "TestMaker");
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IllegalStateException("Could not create the PDF folder.");
        }
        File output = new File(directory, fileName);
        try (FileOutputStream stream = new FileOutputStream(output, false)) {
            stream.write(pdfBytes);
            stream.flush();
        }
        return output.getAbsolutePath();
    }

    private String sanitizeFileName(String requestedName, String extension) {
        String fallback = extension.equals(".png") ? "figure.png" : "test-paper.pdf";
        String cleaned = requestedName == null ? fallback : requestedName.trim();
        cleaned = cleaned.replaceAll("[^\\p{L}\\p{M}\\p{N}._-]", "-");
        if (cleaned.isEmpty()) cleaned = fallback;
        if (!cleaned.toLowerCase().endsWith(extension)) cleaned += extension;
        return cleaned;
    }
}
