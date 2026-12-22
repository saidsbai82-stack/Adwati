package com.learnwithbrotes.adawati;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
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
import java.util.ArrayDeque;

/** Reads the phone's shared storage once the user has granted access. */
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
}
