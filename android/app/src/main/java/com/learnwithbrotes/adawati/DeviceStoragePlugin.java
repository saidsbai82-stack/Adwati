package com.learnwithbrotes.adawati;

import android.Manifest;
import android.content.ClipData;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import androidx.core.content.FileProvider;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Locale;

/** File-manager access to the phone's shared storage once the user granted it. */
@CapacitorPlugin(
    name = "DeviceStorage",
    permissions = { @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }) }
)
public class DeviceStoragePlugin extends Plugin {

    private boolean hasAccess() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return Environment.isExternalStorageManager();
        }
        return getPermissionState("storage") == PermissionState.GRANTED;
    }

    private void answer(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", hasAccess());
        call.resolve(result);
    }

    @PluginMethod
    public void checkAccess(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        if (hasAccess()) {
            answer(call);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            // Android 11+: the user turns on "All files access" in the system settings.
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName())
            );
            if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                intent = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
            }
            startActivityForResult(call, intent, "onSettingsClosed");
        } else {
            requestPermissionForAlias("storage", call, "onPermissionAnswered");
        }
    }

    @ActivityCallback
    private void onSettingsClosed(PluginCall call, ActivityResult result) {
        if (call != null) answer(call);
    }

    @PermissionCallback
    private void onPermissionAnswered(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (!hasAccess()) {
            call.reject("NO_ACCESS");
            return;
        }
        final int limit = call.getInt("limit", 40000);
        new Thread(() -> {
            try {
                File root = Environment.getExternalStorageDirectory();
                int prefix = root.getAbsolutePath().length() + 1;
                JSArray files = new JSArray();
                JSArray folders = new JSArray();
                boolean truncated = false;
                // Level by level, so every top folder is covered before the deep ones.
                ArrayDeque<File> queue = new ArrayDeque<>();
                queue.add(root);
                while (!queue.isEmpty() && !truncated) {
                    File[] children = queue.poll().listFiles();
                    if (children == null) continue;
                    for (File child : children) {
                        if (child.getName().startsWith(".")) continue;
                        String relative = child.getAbsolutePath().substring(prefix);
                        if (child.isDirectory()) {
                            // Android never lets other apps read these two.
                            if (relative.equals("Android/data") || relative.equals("Android/obb")) continue;
                            folders.put(relative);
                            queue.add(child);
                        } else if (files.length() >= limit) {
                            truncated = true;
                            break;
                        } else {
                            JSObject item = new JSObject();
                            item.put("path", relative);
                            item.put("size", child.length());
                            item.put("modified", child.lastModified());
                            files.put(item);
                        }
                    }
                }
                JSObject result = new JSObject();
                result.put("root", root.getAbsolutePath());
                result.put("files", files);
                result.put("folders", folders);
                result.put("truncated", truncated);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("SCAN_FAILED", e);
            }
        }).start();
    }

    // ------------------------------------------------------------ file ops

    private File checked(PluginCall call, String key) throws IOException {
        return checkedPath(call.getString(key));
    }

    private File checkedPath(String path) throws IOException {
        if (path == null || path.isEmpty()) throw new IOException("MISSING_PATH");
        File root = Environment.getExternalStorageDirectory().getCanonicalFile();
        File file = new File(path).getCanonicalFile();
        String rootPath = root.getAbsolutePath();
        String filePath = file.getAbsolutePath();
        // Never operate on the storage root itself or outside shared storage.
        if (filePath.equals(rootPath) || !filePath.startsWith(rootPath + File.separator)) {
            throw new IOException("OUTSIDE_STORAGE");
        }
        return file;
    }

    private void requireAccess(PluginCall call) throws IOException {
        if (!hasAccess()) throw new IOException("NO_ACCESS");
    }

    private boolean deleteRecursive(File file) {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    if (!deleteRecursive(child)) return false;
                }
            }
        }
        return file.delete();
    }

    @PluginMethod
    public void delete(PluginCall call) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File file = checked(call, "path");
                if (!file.exists()) {
                    call.reject("NOT_FOUND");
                    return;
                }
                if (!deleteRecursive(file)) {
                    call.reject("DELETE_FAILED");
                    return;
                }
                call.resolve();
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("DELETE_FAILED", e);
            }
        }).start();
    }

    private String cleanName(String name) throws IOException {
        if (name == null) throw new IOException("MISSING_NAME");
        String clean = name.trim();
        if (clean.isEmpty() || clean.equals(".") || clean.equals("..")
                || clean.contains("/") || clean.contains("\\")) {
            throw new IOException("BAD_NAME");
        }
        return clean;
    }

    @PluginMethod
    public void rename(PluginCall call) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File file = checked(call, "path");
                String name = cleanName(call.getString("name"));
                File target = new File(file.getParentFile(), name);
                if (!file.exists()) {
                    call.reject("NOT_FOUND");
                    return;
                }
                if (target.exists()) {
                    call.reject("ALREADY_EXISTS");
                    return;
                }
                if (!file.renameTo(target)) {
                    call.reject("RENAME_FAILED");
                    return;
                }
                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                call.resolve(result);
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("RENAME_FAILED", e);
            }
        }).start();
    }

    private void copyRecursive(File from, File to) throws IOException {
        if (from.isDirectory()) {
            if (!to.exists() && !to.mkdirs()) throw new IOException("COPY_FAILED");
            File[] children = from.listFiles();
            if (children != null) {
                for (File child : children) {
                    copyRecursive(child, new File(to, child.getName()));
                }
            }
            return;
        }
        File parent = to.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IOException("COPY_FAILED");
        }
        try (InputStream in = new FileInputStream(from);
             OutputStream out = new FileOutputStream(to)) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
        }
        // Keep the original date so sorting stays meaningful.
        to.setLastModified(from.lastModified());
    }

    /** One move/copy; returns an error code, or null on success. */
    private String transferOne(File from, File destDir, boolean move) {
        try {
            if (!from.exists()) return "NOT_FOUND";
            if (!destDir.isDirectory()) return "DEST_NOT_FOLDER";
            File target = new File(destDir, from.getName());
            String fromPath = from.getAbsolutePath();
            String targetPath = target.getCanonicalPath();
            if (targetPath.equals(fromPath)
                    || (from.isDirectory()
                        && targetPath.startsWith(fromPath + File.separator))) {
                return "SAME_PLACE";
            }
            if (target.exists()) return "ALREADY_EXISTS";
            if (move && from.renameTo(target)) return null;
            copyRecursive(from, target);
            if (move && !deleteRecursive(from)) return "MOVE_DELETE_FAILED";
            return null;
        } catch (IOException e) {
            return e.getMessage() != null ? e.getMessage() : (move ? "MOVE_FAILED" : "COPY_FAILED");
        } catch (Exception e) {
            return move ? "MOVE_FAILED" : "COPY_FAILED";
        }
    }

    private void transfer(PluginCall call, boolean move) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File from = checked(call, "path");
                File destDir = checked(call, "destDir");
                String error = transferOne(from, destDir, move);
                if (error != null) {
                    call.reject(error);
                    return;
                }
                JSObject result = new JSObject();
                result.put("path", new File(destDir, from.getName()).getAbsolutePath());
                call.resolve(result);
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject(move ? "MOVE_FAILED" : "COPY_FAILED", e);
            }
        }).start();
    }

    @PluginMethod
    public void move(PluginCall call) {
        transfer(call, true);
    }

    @PluginMethod
    public void copy(PluginCall call) {
        transfer(call, false);
    }

    @PluginMethod
    public void createFolder(PluginCall call) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File parent = checked(call, "parent");
                String name = cleanName(call.getString("name"));
                if (!parent.isDirectory()) {
                    call.reject("DEST_NOT_FOLDER");
                    return;
                }
                File folder = new File(parent, name);
                if (folder.exists()) {
                    call.reject("ALREADY_EXISTS");
                    return;
                }
                if (!folder.mkdirs()) {
                    call.reject("CREATE_FAILED");
                    return;
                }
                JSObject result = new JSObject();
                result.put("path", folder.getAbsolutePath());
                call.resolve(result);
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("CREATE_FAILED", e);
            }
        }).start();
    }

    private String mimeOf(File file) {
        String name = file.getName();
        int dot = name.lastIndexOf('.');
        if (dot >= 0 && dot < name.length() - 1) {
            String ext = name.substring(dot + 1).toLowerCase(Locale.ROOT);
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (mime != null) return mime;
        }
        return "*/*";
    }

    private Uri uriFor(File file) {
        return FileProvider.getUriForFile(
            getContext(), getContext().getPackageName() + ".fileprovider", file);
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            requireAccess(call);
            File file = checked(call, "path");
            if (!file.isFile()) {
                call.reject("NOT_A_FILE");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType(mimeOf(file));
            intent.putExtra(Intent.EXTRA_STREAM, uriFor(file));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(intent, file.getName());
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage());
        } catch (Exception e) {
            call.reject("SHARE_FAILED", e);
        }
    }

    @PluginMethod
    public void openWith(PluginCall call) {
        try {
            requireAccess(call);
            File file = checked(call, "path");
            if (!file.isFile()) {
                call.reject("NOT_A_FILE");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uriFor(file), mimeOf(file));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("NO_APP");
        } catch (IOException e) {
            call.reject(e.getMessage());
        } catch (Exception e) {
            call.reject("OPEN_FAILED", e);
        }
    }

    // ------------------------------------------------------- batch file ops

    private ArrayList<String> pathsOf(PluginCall call) {
        ArrayList<String> paths = new ArrayList<>();
        JSArray array = call.getArray("paths");
        if (array != null) {
            for (int i = 0; i < array.length(); i++) {
                String path = array.optString(i, "");
                if (!path.isEmpty() && !paths.contains(path)) paths.add(path);
            }
        }
        return paths;
    }

    private JSObject batchResult(JSArray results, int succeeded, int failed) {
        JSObject result = new JSObject();
        result.put("results", results);
        result.put("succeeded", succeeded);
        result.put("failed", failed);
        return result;
    }

    private void putResult(JSArray results, String path, String error) {
        JSObject item = new JSObject();
        item.put("path", path);
        item.put("ok", error == null);
        if (error != null) item.put("error", error);
        results.put(item);
    }

    /** Delete many files/folders; one failure never stops the rest. */
    @PluginMethod
    public void deleteMany(PluginCall call) {
        new Thread(() -> {
            try {
                requireAccess(call);
                JSArray results = new JSArray();
                int succeeded = 0;
                int failed = 0;
                for (String path : pathsOf(call)) {
                    String error = null;
                    try {
                        File file = checkedPath(path);
                        if (!file.exists()) error = "NOT_FOUND";
                        else if (!deleteRecursive(file)) error = "DELETE_FAILED";
                    } catch (IOException e) {
                        error = e.getMessage();
                    }
                    if (error == null) succeeded++; else failed++;
                    putResult(results, path, error);
                }
                call.resolve(batchResult(results, succeeded, failed));
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("DELETE_FAILED", e);
            }
        }).start();
    }

    private void transferMany(PluginCall call, boolean move) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File destDir = checked(call, "destDir");
                JSArray results = new JSArray();
                int succeeded = 0;
                int failed = 0;
                for (String path : pathsOf(call)) {
                    String error;
                    try {
                        error = transferOne(checkedPath(path), destDir, move);
                    } catch (IOException e) {
                        error = e.getMessage();
                    }
                    if (error == null) succeeded++; else failed++;
                    putResult(results, path, error);
                }
                call.resolve(batchResult(results, succeeded, failed));
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject(move ? "MOVE_FAILED" : "COPY_FAILED", e);
            }
        }).start();
    }

    @PluginMethod
    public void moveMany(PluginCall call) {
        transferMany(call, true);
    }

    @PluginMethod
    public void copyMany(PluginCall call) {
        transferMany(call, false);
    }

    /** Share many files at once; folders cannot be shared and count as failed. */
    @PluginMethod
    public void shareMany(PluginCall call) {
        try {
            requireAccess(call);
            JSArray results = new JSArray();
            ArrayList<Uri> uris = new ArrayList<>();
            String commonMime = null;
            int failed = 0;
            for (String path : pathsOf(call)) {
                String error = null;
                try {
                    File file = checkedPath(path);
                    if (!file.isFile()) {
                        error = "NOT_A_FILE";
                    } else {
                        uris.add(uriFor(file));
                        String mime = mimeOf(file);
                        if (commonMime == null) commonMime = mime;
                        else if (!commonMime.equals(mime)) commonMime = "*/*";
                    }
                } catch (IOException e) {
                    error = e.getMessage();
                }
                if (error != null) failed++;
                putResult(results, path, error);
            }
            if (uris.isEmpty()) {
                call.resolve(batchResult(results, 0, failed));
                return;
            }
            Intent intent = new Intent(Intent.ACTION_SEND_MULTIPLE);
            intent.setType(commonMime != null ? commonMime : "*/*");
            intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            ClipData clip = ClipData.newUri(getContext().getContentResolver(), "files", uris.get(0));
            for (int i = 1; i < uris.size(); i++) {
                clip.addItem(new ClipData.Item(uris.get(i)));
            }
            intent.setClipData(clip);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(intent, null);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve(batchResult(results, uris.size(), failed));
        } catch (IOException e) {
            call.reject(e.getMessage());
        } catch (Exception e) {
            call.reject("SHARE_FAILED", e);
        }
    }

    // ------------------------------------------------- save / share results

    /** Tool results arrive as one base64 string; cap it so a huge file
     *  fails cleanly instead of exhausting memory (~150 MB decoded). */
    private static final int MAX_BASE64_CHARS = 200 * 1024 * 1024;

    private byte[] decodeData(String data) throws IOException {
        if (data == null || data.isEmpty()) throw new IOException("MISSING_DATA");
        if (data.length() > MAX_BASE64_CHARS) throw new IOException("TOO_LARGE");
        try {
            return Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            throw new IOException("BAD_DATA");
        }
    }

    /** A plain file name: no path separators or characters Android forbids. */
    private String safeFileName(String name) {
        String clean = name == null ? "" : name.trim();
        clean = clean.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-");
        // Trailing dots/spaces confuse some file managers and Windows.
        clean = clean.replaceAll("[. ]+$", "");
        if (clean.isEmpty() || clean.equals(".") || clean.equals("..")) clean = "file";
        if (clean.length() > 180) {
            int dot = clean.lastIndexOf('.');
            String ext = dot > 0 ? clean.substring(dot) : "";
            if (ext.length() > 20) ext = "";
            clean = clean.substring(0, 180 - ext.length()) + ext;
        }
        return clean;
    }

    /** Folder chosen by the user: an absolute path inside shared storage,
     *  or a relative one ("Download", "Documents/My scans") resolved under
     *  the storage root. The root itself is allowed; anything escaping it
     *  ("..", symlinks out) is rejected after canonicalisation. */
    private File checkedFolder(String folder) throws IOException {
        if (folder == null || folder.trim().isEmpty()) throw new IOException("MISSING_FOLDER");
        File root = Environment.getExternalStorageDirectory().getCanonicalFile();
        String trimmed = folder.trim();
        File dir = new File(trimmed).isAbsolute()
            ? new File(trimmed).getCanonicalFile()
            : new File(root, trimmed).getCanonicalFile();
        String rootPath = root.getAbsolutePath();
        String dirPath = dir.getAbsolutePath();
        if (!dirPath.equals(rootPath) && !dirPath.startsWith(rootPath + File.separator)) {
            throw new IOException("OUTSIDE_STORAGE");
        }
        // Android never lets other apps write into these two.
        String relative = dirPath.equals(rootPath) ? "" : dirPath.substring(rootPath.length() + 1);
        if (relative.equals("Android/data") || relative.startsWith("Android/data" + File.separator)
                || relative.equals("Android/obb") || relative.startsWith("Android/obb" + File.separator)) {
            throw new IOException("OUTSIDE_STORAGE");
        }
        return dir;
    }

    /** First free "name.ext", "name (1).ext", … — never overwrites. The
     *  createNewFile claim also closes the race with another writer. */
    private File claimUniqueFile(File dir, String name) throws IOException {
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot) : "";
        for (int i = 0; i < 1000; i++) {
            File candidate = new File(dir, i == 0 ? name : base + " (" + i + ")" + ext);
            if (candidate.createNewFile()) return candidate;
        }
        throw new IOException("ALREADY_EXISTS");
    }

    private void writeBytes(File file, byte[] bytes) throws IOException {
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        } catch (IOException e) {
            // Do not leave a half-written result behind.
            file.delete();
            throw e;
        }
    }

    /** Save a tool result (base64) into a folder the user picked on the
     *  phone. Creates the folder if needed, never overwrites an existing
     *  file, and asks the media scanner to index the new file. */
    @PluginMethod
    public void writeFile(PluginCall call) {
        new Thread(() -> {
            try {
                requireAccess(call);
                File dir = checkedFolder(call.getString("folder"));
                String name = safeFileName(call.getString("name"));
                byte[] bytes = decodeData(call.getString("data"));
                if (dir.exists() && !dir.isDirectory()) {
                    call.reject("DEST_NOT_FOLDER");
                    return;
                }
                if (!dir.exists() && !dir.mkdirs()) {
                    call.reject("CREATE_FAILED");
                    return;
                }
                File target = claimUniqueFile(dir, name);
                writeBytes(target, bytes);
                String mime = call.getString("mimeType");
                if (mime == null || mime.isEmpty() || mime.equals("*/*")) mime = mimeOf(target);
                MediaScannerConnection.scanFile(
                    getContext(),
                    new String[] { target.getAbsolutePath() },
                    new String[] { mime },
                    null
                );
                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                result.put("name", target.getName());
                result.put("size", target.length());
                call.resolve(result);
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("WRITE_FAILED", e);
            }
        }).start();
    }

    /** Write one result into a fresh cache folder for sharing. Cache needs
     *  no storage permission, so sharing works before "all files" access. */
    private File writeToShareCache(File dir, String name, byte[] bytes) throws IOException {
        File target = claimUniqueFile(dir, safeFileName(name));
        writeBytes(target, bytes);
        return target;
    }

    private File freshShareDir() throws IOException {
        File base = new File(getContext().getCacheDir(), "shared");
        if (!base.exists() && !base.mkdirs()) throw new IOException("WRITE_FAILED");
        // Prune share folders older than a day (best effort).
        File[] old = base.listFiles();
        if (old != null) {
            long cutoff = System.currentTimeMillis() - 24L * 60 * 60 * 1000;
            for (File child : old) {
                if (child.lastModified() < cutoff) deleteRecursive(child);
            }
        }
        File dir = new File(base, String.valueOf(System.currentTimeMillis()));
        if (!dir.mkdirs()) throw new IOException("WRITE_FAILED");
        return dir;
    }

    /** Share tool results (base64) to other apps via the system chooser.
     *  Accepts { files: [{ name, data, mimeType? }] }; one file uses
     *  ACTION_SEND, several use ACTION_SEND_MULTIPLE. */
    @PluginMethod
    public void shareFiles(PluginCall call) {
        new Thread(() -> {
            try {
                JSArray files = call.getArray("files");
                if (files == null || files.length() == 0) {
                    call.reject("MISSING_DATA");
                    return;
                }
                File dir = freshShareDir();
                ArrayList<Uri> uris = new ArrayList<>();
                ArrayList<String> names = new ArrayList<>();
                String commonMime = null;
                for (int i = 0; i < files.length(); i++) {
                    org.json.JSONObject item = files.optJSONObject(i);
                    if (item == null) throw new IOException("BAD_DATA");
                    String name = item.optString("name", "file");
                    byte[] bytes = decodeData(item.optString("data", null));
                    File written = writeToShareCache(dir, name, bytes);
                    uris.add(uriFor(written));
                    names.add(written.getName());
                    String mime = item.optString("mimeType", "");
                    if (mime.isEmpty() || mime.equals("*/*")) mime = mimeOf(written);
                    if (commonMime == null) commonMime = mime;
                    else if (!commonMime.equals(mime)) commonMime = "*/*";
                }
                Intent intent;
                if (uris.size() == 1) {
                    intent = new Intent(Intent.ACTION_SEND);
                    intent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
                } else {
                    intent = new Intent(Intent.ACTION_SEND_MULTIPLE);
                    intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
                }
                intent.setType(commonMime != null ? commonMime : "*/*");
                ClipData clip = ClipData.newUri(
                    getContext().getContentResolver(), "files", uris.get(0));
                for (int i = 1; i < uris.size(); i++) {
                    clip.addItem(new ClipData.Item(uris.get(i)));
                }
                intent.setClipData(clip);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(
                    intent, uris.size() == 1 ? names.get(0) : null);
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(chooser);
                JSObject result = new JSObject();
                result.put("shared", uris.size());
                call.resolve(result);
            } catch (IOException e) {
                call.reject(e.getMessage());
            } catch (Exception e) {
                call.reject("SHARE_FAILED", e);
            }
        }).start();
    }
}
