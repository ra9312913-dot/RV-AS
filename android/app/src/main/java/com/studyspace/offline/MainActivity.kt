package com.studyspace.offline

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.File
import java.io.FileOutputStream

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExport: Triple<String, ByteArray, String>? = null
    private var pendingCameraPermissionRequest: PermissionRequest? = null

    private fun resolveDisplayName(uri: Uri): String {
        var name: String? = null
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) name = cursor.getString(idx)
                }
            }
        } catch (_: Exception) {
            // Ignore metadata query failure
        }
        val clean = (name ?: uri.lastPathSegment ?: "document").substringAfterLast('/')
        return clean.replace(Regex("[^a-zA-Z0-9._ -]"), "_").ifBlank { "document" }
    }

    private fun stageUriToCache(uri: Uri): Uri {
        return try {
            val dir = File(cacheDir, "picked_imports").apply {
                if (!exists()) mkdirs()
                // Clean stale cached imports older than 10 minutes
                listFiles()?.forEach { old ->
                    if (System.currentTimeMillis() - old.lastModified() > 600_000L) {
                        old.delete()
                    }
                }
            }
            val filename = resolveDisplayName(uri)
            val destFile = File(dir, "${System.currentTimeMillis()}_$filename")
            contentResolver.openInputStream(uri)?.use { input ->
                FileOutputStream(destFile).use { output ->
                    input.copyTo(output, bufferSize = 65536)
                }
            }
            if (destFile.exists() && destFile.length() > 0L) Uri.fromFile(destFile) else uri
        } catch (_: Exception) {
            uri
        }
    }

    private val filePickerLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = fileChooserCallback
            fileChooserCallback = null
            if (callback == null) return@registerForActivityResult

            if (result.resultCode != Activity.RESULT_OK || result.data == null) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }

            val data = result.data
            val clipData = data?.clipData
            val rawUris = when {
                clipData != null && clipData.itemCount > 0 -> {
                    Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }

            if (rawUris == null || rawUris.isEmpty()) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }

            Thread {
                val staged = rawUris.map { uri -> stageUriToCache(uri) }.toTypedArray()
                runOnUiThread {
                    callback.onReceiveValue(staged)
                }
            }.start()
        }

    private val storagePermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val queued = pendingExport
            pendingExport = null
            if (granted && queued != null) {
                writeToLegacyDownloads(queued.first, queued.second, queued.third)
            } else if (queued != null) {
                Toast.makeText(this, "Storage permission needed to save to Downloads", Toast.LENGTH_SHORT).show()
            }
        }

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val req = pendingCameraPermissionRequest
            pendingCameraPermissionRequest = null
            if (req != null) {
                if (granted) {
                    req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } else {
                    req.deny()
                    Toast.makeText(this, "Camera permission is needed to scan equations", Toast.LENGTH_SHORT).show()
                }
            }
        }

    inner class AndroidNativeBridge {
        @JavascriptInterface
        fun saveBase64File(filename: String, base64Data: String, mimeType: String): Boolean {
            return try {
                val cleanBase64 = base64Data.substringAfter("base64,", base64Data)
                val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
                val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")

                runOnUiThread {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        saveWithMediaStore(safeName, bytes, mimeType)
                    } else {
                        // Android 8.1 Oreo (API 27) & Android 9 (API 28)
                        val granted = ContextCompat.checkSelfPermission(
                            this@MainActivity,
                            Manifest.permission.WRITE_EXTERNAL_STORAGE
                        ) == PackageManager.PERMISSION_GRANTED

                        if (granted) {
                            writeToLegacyDownloads(safeName, bytes, mimeType)
                        } else {
                            pendingExport = Triple(safeName, bytes, mimeType)
                            storagePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                        }
                    }
                }
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun saveWithMediaStore(filename: String, bytes: ByteArray, mimeType: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, filename)
            put(MediaStore.Downloads.MIME_TYPE, mimeType)
            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        }
        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        if (uri != null) {
            contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            Toast.makeText(this, "Saved to Downloads/$filename", Toast.LENGTH_SHORT).show()
        }
    }

    @Suppress("DEPRECATION")
    private fun writeToLegacyDownloads(filename: String, bytes: ByteArray, _mimeType: String) {
        val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        if (!dir.exists()) dir.mkdirs()
        val outFile = File(dir, filename)
        FileOutputStream(outFile).use { it.write(bytes) }
        Toast.makeText(this, "Saved to Downloads/$filename", Toast.LENGTH_SHORT).show()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Serves bundled offline Vite dist/ files placed in app/src/main/assets/ at root "/"
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = true
            useWideViewPort = true
            loadWithOverviewMode = true
            cacheMode = WebSettings.LOAD_DEFAULT
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false
        }

        webView.addJavascriptInterface(AndroidNativeBridge(), "AndroidNativeBridge")

        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val response = assetLoader.shouldInterceptRequest(request.url)
                val path = request.url.path?.lowercase()
                if (response != null && path != null) {
                    if (path.endsWith(".mjs") || path.endsWith(".js")) {
                        response.mimeType = "application/javascript"
                    }
                }
                return response
            }
        }

        // Enables <input type="file"> and live getUserMedia camera capture on Android tablets
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.CAMERA
                    ) == PackageManager.PERMISSION_GRANTED
                    if (granted) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                    } else {
                        pendingCameraPermissionRequest?.deny()
                        pendingCameraPermissionRequest = request
                        cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                } else {
                    request.deny()
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback

                val prefersImage = fileChooserParams?.acceptTypes?.any {
                    it.startsWith("image/")
                } == true && fileChooserParams.acceptTypes.none { it == "*/*" || it.contains("pdf") }

                val mimeFilter = if (prefersImage) "image/*" else "*/*"

                val docIntent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mimeFilter
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                }

                try {
                    filePickerLauncher.launch(docIntent)
                } catch (_: Exception) {
                    val fallbackIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = mimeFilter
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    filePickerLauncher.launch(Intent.createChooser(fallbackIntent, "Select File"))
                }
                return true
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){return window.__studyAppGoBack ? window.__studyAppGoBack() : false;})()"
                ) { handled ->
                    if (handled != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })

        // Copy Vite 'dist/' output directly into android/app/src/main/assets/
        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                )
        }
    }
}
