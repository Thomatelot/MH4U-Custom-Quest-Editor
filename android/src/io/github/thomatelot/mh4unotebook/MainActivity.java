/*
 * MH4U Quest Notebook (Android): the editor's web pages (assets/www) in a WebView, with Android's file
 * pickers for its open / save dialogs (see android/web/bridge.js). No permission is needed: files are
 * read and written only where the user chooses them, through Android's own pickers.
 */
package io.github.thomatelot.mh4unotebook;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int REQ_OPEN = 1;
    private static final int REQ_SAVE = 2;
    private static final int REQ_TREE = 3;

    private WebView web;
    // the request waiting for Android's picker
    private int pendingId;
    private byte[] pendingData;
    private String pendingName;
    private JSONArray pendingFiles;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // the quest library is kept in localStorage
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);            // the pages are in the app (file:///android_asset)
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file:")) {
                    return false;
                }
                openUrlOutside(url);           // links to the web open in the browser
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "MH4UAndroid");
        if (state != null) {
            web.restoreState(state);
        }
        if (web.getUrl() == null) {
            web.loadUrl("file:///android_asset/www/index.html");
        }
        setContentView(web);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        // the page first closes its own overlay or dialog, then goes back, then the app closes
        web.evaluateJavascript("(window.MH4UBack && window.MH4UBack()) ? 'yes' : 'no'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (value != null && value.contains("yes")) {
                    return;
                }
                if (web.canGoBack()) {
                    web.goBack();
                } else {
                    finish();
                }
            }
        });
    }

    private void openUrlOutside(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException e) {
            // no browser: nothing to do
        }
    }

    /* ------------------------------------------------------------------ answers to the page */
    private void reply(final int id, final JSONObject result) {
        final String js = "window.MH4UBridgeResult(" + id + "," + JSONObject.quote(result.toString()) + ")";
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }

    private static JSONObject obj(String key, Object value) {
        JSONObject o = new JSONObject();
        try {
            o.put(key, value);
        } catch (Exception e) {
            // cannot happen with these values
        }
        return o;
    }

    private void fail(int id, Exception e) {
        reply(id, obj("error", e.getClass().getSimpleName() + ": " + e.getMessage()));
    }

    /* ------------------------------------------------------------------ files */
    private String displayName(Uri uri) {
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null);
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null) {
                    return n;
                }
            }
        } catch (Exception e) {
            // fall back to the last part of the address
        } finally {
            if (c != null) {
                c.close();
            }
        }
        String p = uri.getLastPathSegment();
        return p == null ? "file" : p.substring(p.lastIndexOf('/') + 1);
    }

    private byte[] readAll(Uri uri) throws Exception {
        InputStream in = getContentResolver().openInputStream(uri);
        if (in == null) {
            throw new Exception("cannot read " + uri);
        }
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }

    private void writeAll(Uri uri, byte[] data) throws Exception {
        OutputStream out;
        try {
            out = getContentResolver().openOutputStream(uri, "wt");     // truncated if it existed
        } catch (Exception e) {
            out = getContentResolver().openOutputStream(uri, "w");      // some providers know "w" only
        }
        if (out == null) {
            throw new Exception("cannot write " + uri);
        }
        try {
            out.write(data);
        } finally {
            out.close();
        }
    }

    private static String mimeOf(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".txt")) {
            return "text/plain";
        }
        return "application/octet-stream";
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        int id = pendingId;
        if (result != RESULT_OK || data == null) {
            reply(id, request == REQ_OPEN ? obj("files", new JSONArray()) : obj("cancelled", true));
            return;
        }
        try {
            if (request == REQ_OPEN) {
                JSONArray files = new JSONArray();
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        files.put(fileJson(clip.getItemAt(i).getUri()));
                    }
                } else if (data.getData() != null) {
                    files.put(fileJson(data.getData()));
                }
                reply(id, obj("files", files));
            } else if (request == REQ_SAVE) {
                Uri uri = data.getData();
                writeAll(uri, pendingData);
                JSONObject r = obj("ok", true);
                r.put("name", displayName(uri));
                reply(id, r);
            } else if (request == REQ_TREE) {
                Uri tree = data.getData();
                ContentResolver cr = getContentResolver();
                Uri dir = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
                int count = 0;
                for (int i = 0; i < pendingFiles.length(); i++) {
                    JSONObject f = pendingFiles.getJSONObject(i);
                    String name = f.getString("name");
                    Uri doc = DocumentsContract.createDocument(cr, dir, mimeOf(name), name);
                    if (doc != null) {
                        writeAll(doc, Base64.decode(f.getString("data"), Base64.DEFAULT));
                        count++;
                    }
                }
                JSONObject r = obj("ok", true);
                r.put("count", count);
                reply(id, r);
            }
        } catch (Exception e) {
            fail(id, e);
        } finally {
            pendingData = null;
            pendingFiles = null;
        }
    }

    private JSONObject fileJson(Uri uri) throws Exception {
        JSONObject f = new JSONObject();
        f.put("name", displayName(uri));
        f.put("data", Base64.encodeToString(readAll(uri), Base64.NO_WRAP));
        return f;
    }

    /* ------------------------------------------------------------------ called by the page (bridge.js) */
    // public: the WebView calls these methods by reflection
    public class Bridge {
        @JavascriptInterface
        public void openFiles(final int id, final boolean multiple, final String accept) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingId = id;
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
                    try {
                        startActivityForResult(i, REQ_OPEN);
                    } catch (ActivityNotFoundException e) {
                        fail(id, e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void saveFile(final int id, final String name, final String base64) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingId = id;
                    pendingName = name;
                    pendingData = Base64.decode(base64, Base64.DEFAULT);
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mimeOf(name));
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, REQ_SAVE);
                    } catch (ActivityNotFoundException e) {
                        fail(id, e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void saveFiles(final int id, final String json) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingId = id;
                    try {
                        pendingFiles = new JSONArray(json);
                    } catch (Exception e) {
                        fail(id, e);
                        return;
                    }
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    try {
                        startActivityForResult(i, REQ_TREE);
                    } catch (ActivityNotFoundException e) {
                        fail(id, e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openUrlOutside(url);
                }
            });
        }

        @JavascriptInterface
        public String platform() {
            return "android " + Build.VERSION.RELEASE;
        }
    }
}
