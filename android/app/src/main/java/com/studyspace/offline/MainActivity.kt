package com.studyspace.offline

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.storage.StorageManager
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Base64
import android.view.MotionEvent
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
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.vision.digitalink.DigitalInkRecognition
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModel
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModelIdentifier
import com.google.mlkit.vision.digitalink.DigitalInkRecognizer
import com.google.mlkit.vision.digitalink.DigitalInkRecognizerOptions
import com.google.mlkit.vision.digitalink.Ink
import com.google.mlkit.vision.digitalink.RecognitionContext
import com.google.mlkit.vision.digitalink.WritingArea
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExport: Triple<String, ByteArray, String>? = null
    private var pendingCameraPermissionRequest: PermissionRequest? = null
    private var pendingUsbPermCallbackId: String? = null
    private var pendingBtPermCallbackId: String? = null
    private var pendingBtEnableCallbackId: String? = null
    private var btServerSocket: BluetoothServerSocket? = null
    @Volatile
    private var btServerRunning: Boolean = false
    private var cachedInkTag: String? = null
    private var cachedInkRecognizer: DigitalInkRecognizer? = null
    private var activeBiometricPrompt: BiometricPrompt? = null
    private var lastNativeStylusPingMs: Long = 0L
    private var lastNativeStylusEraser: Boolean = false

    private val btAppUuid: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    private fun dispatchBiometricResult(callbackId: String, payload: JSONObject) {
        val idLit = JSONObject.quote(callbackId)
        val payloadStr = JSONObject.quote(payload.toString())
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "window.__slateBiometricCallback && window.__slateBiometricCallback($idLit, $payloadStr);",
                    null
                )
            }
        }
    }

    private fun dispatchInkResult(callbackId: String, payload: JSONObject) {
        val idLit = JSONObject.quote(callbackId)
        val payloadStr = JSONObject.quote(payload.toString())
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "window.__slateNativeInkCallback && window.__slateNativeInkCallback($idLit, $payloadStr);",
                    null
                )
            }
        }
    }

    private fun buildDigitalInkModel(langTag: String): DigitalInkRecognitionModel? {
        val identifier = DigitalInkRecognitionModelIdentifier.fromLanguageTag(langTag)
            ?: DigitalInkRecognitionModelIdentifier.fromLanguageTag("en-US")
            ?: return null
        return DigitalInkRecognitionModel.builder(identifier).build()
    }

    private fun getOrCreateInkRecognizer(langTag: String, model: DigitalInkRecognitionModel): DigitalInkRecognizer {
        val existing = cachedInkRecognizer
        if (existing != null && cachedInkTag == langTag) {
            return existing
        }
        existing?.close()
        val next = DigitalInkRecognition.getClient(
            DigitalInkRecognizerOptions.builder(model).build()
        )
        cachedInkRecognizer = next
        cachedInkTag = langTag
        return next
    }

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
            val singleUri = data?.data
            val rawUris = when {
                clipData != null && clipData.itemCount > 0 -> {
                    Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
                }
                singleUri != null -> arrayOf(singleUri)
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

    private val usbPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val cbId = pendingUsbPermCallbackId
            pendingUsbPermCallbackId = null
            if (cbId != null) {
                val idLit = JSONObject.quote(cbId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateUsbPermCallback && window.__slateUsbPermCallback($idLit, $granted);",
                            null
                        )
                    }
                }
            }
        }

    private val btPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
            val cbId = pendingBtPermCallbackId
            pendingBtPermCallbackId = null
            val granted = results.values.all { it }
            if (cbId != null) {
                val idLit = JSONObject.quote(cbId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateBtPermCallback && window.__slateBtPermCallback($idLit, $granted);",
                            null
                        )
                    }
                }
            }
        }

    private val btEnableLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val cbId = pendingBtEnableCallbackId
            pendingBtEnableCallbackId = null
            val enabled = result.resultCode == Activity.RESULT_OK || (getBluetoothAdapter()?.isEnabled == true)
            if (cbId != null) {
                val idLit = JSONObject.quote(cbId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateBtEnableCallback && window.__slateBtEnableCallback($idLit, $enabled);",
                            null
                        )
                    }
                }
            }
        }

    private fun getBluetoothAdapter(): BluetoothAdapter? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val bm = getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
                bm?.adapter
            } else {
                @Suppress("DEPRECATION")
                BluetoothAdapter.getDefaultAdapter()
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun hasBluetoothConnectPerm(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) ==
                PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH) ==
                PackageManager.PERMISSION_GRANTED
        }
    }

    private fun getBluetoothInboxDir(): File {
        return File(cacheDir, "bt_inbox").apply {
            if (!exists()) mkdirs()
        }
    }

    private fun discoverBluetoothInboxDirs(): List<File> {
        val dirs = mutableListOf(getBluetoothInboxDir())
        val candidates = listOf(
            File(Environment.getExternalStorageDirectory(), "bluetooth"),
            File(Environment.getExternalStorageDirectory(), "Download/Bluetooth"),
            File(Environment.getExternalStorageDirectory(), "Downloads/bluetooth"),
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        )
        for (c in candidates) {
            if (c.exists() && c.isDirectory && c.canRead()) {
                dirs.add(c)
            }
        }
        return dirs
    }

    private fun isAllowedBluetoothFile(file: File): Boolean {
        val canon = try { file.canonicalPath } catch (_: Exception) { return false }
        return discoverBluetoothInboxDirs().any { dir ->
            val rootPath = try { dir.canonicalPath } catch (_: Exception) { dir.absolutePath }
            canon == rootPath || canon.startsWith("$rootPath${File.separator}")
        }
    }

    private fun stageIncomingIntentUri(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: return
        val uri: Uri? = when (action) {
            Intent.ACTION_SEND -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
                }
            }
            Intent.ACTION_VIEW -> intent.data
            else -> null
        }
        if (uri == null) return
        Thread {
            try {
                val filename = resolveDisplayName(uri)
                val destFile = File(getBluetoothInboxDir(), "${System.currentTimeMillis()}_$filename")
                contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(destFile).use { output ->
                        input.copyTo(output, bufferSize = 65536)
                    }
                }
                if (destFile.exists() && destFile.length() > 0L) {
                    val payload = JSONObject()
                        .put("name", filename)
                        .put("path", destFile.absolutePath)
                        .put("size", destFile.length())
                    val lit = JSONObject.quote(payload.toString())
                    runOnUiThread {
                        if (::webView.isInitialized) {
                            webView.evaluateJavascript(
                                "window.__slateBtFileReceived && window.__slateBtFileReceived($lit);",
                                null
                            )
                        }
                    }
                }
            } catch (_: Exception) {
                // Ignore transient intent URI failure
            }
        }.start()
    }

    private data class UsbRootVolume(val id: String, val label: String, val dir: File, val removable: Boolean)

    private fun discoverUsbVolumes(): List<UsbRootVolume> {
        val roots = mutableListOf<UsbRootVolume>()
        val seenPaths = mutableSetOf<String>()

        fun addCandidate(id: String, label: String, dir: File?, removable: Boolean) {
            if (dir == null || !dir.exists() || !dir.isDirectory || !dir.canRead()) return
            val canon = try { dir.canonicalPath } catch (_: Exception) { dir.absolutePath }
            if (seenPaths.add(canon)) {
                roots.add(UsbRootVolume(id, label, File(canon), removable))
            }
        }

        try {
            val sm = getSystemService(Context.STORAGE_SERVICE) as? StorageManager
            if (sm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                for (vol in sm.storageVolumes) {
                    val dir: File? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        vol.directory
                    } else {
                        val uuid = vol.uuid
                        when {
                            vol.isPrimary -> Environment.getExternalStorageDirectory()
                            !uuid.isNullOrBlank() -> File("/storage/$uuid")
                            else -> null
                        }
                    }
                    val desc = vol.getDescription(this).takeIf { !it.isNullOrBlank() }
                        ?: (if (vol.isRemovable) "USB / External Drive" else "Internal Storage")
                    val id = vol.uuid ?: (if (vol.isPrimary) "primary" else "vol_${roots.size}")
                    addCandidate(id, desc, dir, vol.isRemovable)
                }
            }
        } catch (_: Exception) {
            // Fall through to filesystem mounts scan
        }

        // Direct mount scans for Android 8.1 tablets with OTG adapters
        for (parentPath in listOf("/storage", "/mnt", "/mnt/media_rw")) {
            val parent = File(parentPath)
            parent.listFiles()?.forEach { child ->
                val name = child.name
                if (name != "emulated" && name != "self" && child.isDirectory && child.canRead()) {
                    addCandidate(name, "USB / External ($name)", child, true)
                }
            }
        }

        val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        addCandidate("downloads", "Tablet Downloads", downloads, false)
        return roots
    }

    private fun isAllowedUsbFile(file: File): Boolean {
        val canon = try { file.canonicalPath } catch (_: Exception) { return false }
        return discoverUsbVolumes().any { vol ->
            val rootPath = vol.dir.canonicalPath
            canon == rootPath || canon.startsWith("$rootPath${File.separator}")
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

        @JavascriptInterface
        fun isUsbBridgeSupported(): Boolean {
            return true
        }

        @JavascriptInterface
        fun requestUsbStoragePermission(callbackId: String) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val idLit = JSONObject.quote(callbackId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateUsbPermCallback && window.__slateUsbPermCallback($idLit, true);",
                            null
                        )
                    }
                }
                return
            }
            val granted = ContextCompat.checkSelfPermission(
                this@MainActivity,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                val idLit = JSONObject.quote(callbackId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateUsbPermCallback && window.__slateUsbPermCallback($idLit, true);",
                            null
                        )
                    }
                }
            } else {
                pendingUsbPermCallbackId = callbackId
                runOnUiThread {
                    usbPermissionLauncher.launch(Manifest.permission.READ_EXTERNAL_STORAGE)
                }
            }
        }

        @JavascriptInterface
        fun listUsbVolumes(): String {
            val arr = JSONArray()
            for (v in discoverUsbVolumes()) {
                arr.put(
                    JSONObject()
                        .put("id", v.id)
                        .put("label", v.label)
                        .put("path", v.dir.absolutePath)
                        .put("removable", v.removable)
                )
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun listUsbEntries(dirPath: String, allowedExtsJson: String): String {
            val arr = JSONArray()
            val dir = File(dirPath)
            if (!dir.exists() || !dir.isDirectory || !isAllowedUsbFile(dir)) {
                return arr.toString()
            }
            val allowed = mutableSetOf<String>()
            try {
                val parsed = JSONArray(allowedExtsJson)
                for (i in 0 until parsed.length()) {
                    allowed.add(parsed.getString(i).lowercase().trim().removePrefix("."))
                }
            } catch (_: Exception) {
                allowed.addAll(listOf("pdf", "txt", "md", "json"))
            }

            val children = dir.listFiles()?.sortedWith(
                compareBy<File>({ !it.isDirectory }, { it.name.lowercase() })
            ) ?: return arr.toString()

            for (child in children) {
                if (child.name.startsWith(".")) continue
                val ext = child.extension.lowercase()
                if (!child.isDirectory && allowed.isNotEmpty() && !allowed.contains(ext)) continue
                arr.put(
                    JSONObject()
                        .put("name", child.name)
                        .put("path", child.absolutePath)
                        .put("isDir", child.isDirectory)
                        .put("size", if (child.isDirectory) 0L else child.length())
                        .put("ext", ext)
                        .put("lastModified", child.lastModified())
                )
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun readUsbFileBase64(filePath: String): String {
            return try {
                val file = File(filePath)
                if (!file.exists() || !file.isFile || !isAllowedUsbFile(file)) {
                    return JSONObject().put("ok", false).put("error", "Access denied or file not found").toString()
                }
                val maxBytes = 32L * 1024L * 1024L
                if (file.length() > maxBytes) {
                    return JSONObject().put("ok", false).put("error", "File exceeds 32 MB limit for 3 GB tablets").toString()
                }
                val bytes = FileInputStream(file).use { it.readBytes() }
                val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                JSONObject().put("ok", true).put("base64", b64).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("error", e.message ?: "Read failed").toString()
            }
        }

        @JavascriptInterface
        fun saveUsbFileBase64(dirPath: String, filename: String, base64Data: String): String {
            return try {
                val dir = File(dirPath)
                if (!dir.exists() || !dir.isDirectory || !isAllowedUsbFile(dir)) {
                    return JSONObject().put("ok", false).put("error", "Invalid USB destination").toString()
                }
                val cleanName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "note_export.json" }
                val outFile = File(dir, cleanName)
                if (!isAllowedUsbFile(outFile)) {
                    return JSONObject().put("ok", false).put("error", "Invalid path").toString()
                }
                val cleanB64 = base64Data.substringAfter("base64,", base64Data)
                val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
                FileOutputStream(outFile).use { it.write(bytes) }
                JSONObject().put("ok", true).put("savedPath", outFile.absolutePath).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("error", e.message ?: "Write failed (read-only USB)").toString()
            }
        }

        @JavascriptInterface
        fun isBluetoothSupported(): Boolean {
            return getBluetoothAdapter() != null
        }

        @JavascriptInterface
        fun isBluetoothEnabled(): Boolean {
            return getBluetoothAdapter()?.isEnabled == true
        }

        @JavascriptInterface
        fun requestBluetoothPermissions(callbackId: String) {
            val needed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                arrayOf(
                    Manifest.permission.BLUETOOTH_CONNECT,
                    Manifest.permission.BLUETOOTH_SCAN,
                    Manifest.permission.READ_EXTERNAL_STORAGE
                )
            } else {
                arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
            }
            val missing = needed.filter {
                ContextCompat.checkSelfPermission(this@MainActivity, it) != PackageManager.PERMISSION_GRANTED
            }
            if (missing.isEmpty()) {
                val idLit = JSONObject.quote(callbackId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__slateBtPermCallback && window.__slateBtPermCallback($idLit, true);",
                            null
                        )
                    }
                }
            } else {
                pendingBtPermCallbackId = callbackId
                runOnUiThread {
                    btPermissionLauncher.launch(missing.toTypedArray())
                }
            }
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        fun requestEnableBluetooth(callbackId: String) {
            val adapter = getBluetoothAdapter()
            if (adapter == null) {
                val idLit = JSONObject.quote(callbackId)
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__slateBtEnableCallback && window.__slateBtEnableCallback($idLit, false);",
                        null
                    )
                }
                return
            }
            if (adapter.isEnabled) {
                val idLit = JSONObject.quote(callbackId)
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__slateBtEnableCallback && window.__slateBtEnableCallback($idLit, true);",
                        null
                    )
                }
                return
            }
            pendingBtEnableCallbackId = callbackId
            runOnUiThread {
                btEnableLauncher.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
            }
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        fun listPairedBluetoothDevices(): String {
            val arr = JSONArray()
            val adapter = getBluetoothAdapter() ?: return arr.toString()
            if (!hasBluetoothConnectPerm()) return arr.toString()
            try {
                val bonded = adapter.bondedDevices ?: emptySet()
                for (dev in bonded) {
                    val major = dev.bluetoothClass?.majorDeviceClass ?: 0
                    val kind = when (major) {
                        BluetoothClass.Device.Major.PHONE -> "Phone"
                        BluetoothClass.Device.Major.COMPUTER -> "Tablet / Laptop"
                        else -> "Bluetooth Device"
                    }
                    arr.put(
                        JSONObject()
                            .put("name", dev.name ?: "Unnamed Device")
                            .put("address", dev.address ?: "")
                            .put("kind", kind)
                    )
                }
            } catch (_: SecurityException) {
                // Permission missing
            }
            return arr.toString()
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        fun startBluetoothReceiveServer(): String {
            val adapter = getBluetoothAdapter()
                ?: return JSONObject().put("ok", false).put("error", "Bluetooth unavailable on device").toString()
            if (!adapter.isEnabled) {
                return JSONObject().put("ok", false).put("error", "Turn on Bluetooth first").toString()
            }
            if (!hasBluetoothConnectPerm()) {
                return JSONObject().put("ok", false).put("error", "Bluetooth permission required").toString()
            }
            if (btServerRunning) {
                return JSONObject().put("ok", true).put("listening", true).toString()
            }
            btServerRunning = true
            Thread {
                try {
                    val server = adapter.listenUsingRfcommWithServiceRecord("StudySpaceBT", btAppUuid)
                    btServerSocket = server
                    while (btServerRunning) {
                        val socket: BluetoothSocket = server.accept() ?: break
                        try {
                            val dis = DataInputStream(BufferedInputStream(socket.inputStream))
                            val magic = ByteArray(4)
                            dis.readFully(magic)
                            if (String(magic) == "SSBT") {
                                val nameLen = dis.readUnsignedShort().coerceIn(1, 256)
                                val nameBytes = ByteArray(nameLen)
                                dis.readFully(nameBytes)
                                val rawName = String(nameBytes, Charsets.UTF_8)
                                    .replace(Regex("[^a-zA-Z0-9._ -]"), "_")
                                    .ifBlank { "bluetooth_file.bin" }
                                val byteLen = dis.readLong().coerceIn(0L, 32L * 1024L * 1024L)
                                val outFile = File(getBluetoothInboxDir(), "${System.currentTimeMillis()}_$rawName")
                                FileOutputStream(outFile).use { fos ->
                                    val buf = ByteArray(16384)
                                    var remaining = byteLen
                                    while (remaining > 0) {
                                        val read = dis.read(buf, 0, minOf(buf.size.toLong(), remaining).toInt())
                                        if (read < 0) break
                                        fos.write(buf, 0, read)
                                        remaining -= read
                                    }
                                }
                                val payload = JSONObject()
                                    .put("name", rawName)
                                    .put("path", outFile.absolutePath)
                                    .put("size", outFile.length())
                                val lit = JSONObject.quote(payload.toString())
                                runOnUiThread {
                                    if (::webView.isInitialized) {
                                        webView.evaluateJavascript(
                                            "window.__slateBtFileReceived && window.__slateBtFileReceived($lit);",
                                            null
                                        )
                                    }
                                }
                            }
                        } catch (_: Exception) {
                            // Single transfer aborted
                        } finally {
                            try { socket.close() } catch (_: Exception) {}
                        }
                    }
                } catch (_: Exception) {
                    // Server stopped or closed
                } finally {
                    btServerRunning = false
                    try { btServerSocket?.close() } catch (_: Exception) {}
                    btServerSocket = null
                }
            }.start()
            return JSONObject().put("ok", true).put("listening", true).toString()
        }

        @JavascriptInterface
        fun stopBluetoothReceiveServer() {
            btServerRunning = false
            try { btServerSocket?.close() } catch (_: Exception) {}
            btServerSocket = null
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        fun sendFileOverBluetooth(address: String, filename: String, base64Data: String, callbackId: String) {
            val adapter = getBluetoothAdapter()
            if (adapter == null || !adapter.isEnabled || !hasBluetoothConnectPerm()) {
                val idLit = JSONObject.quote(callbackId)
                val errLit = JSONObject.quote("Bluetooth disabled or permission denied")
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__slateBtSendCallback && window.__slateBtSendCallback($idLit, false, $errLit);",
                        null
                    )
                }
                return
            }
            Thread {
                var socket: BluetoothSocket? = null
                try {
                    val device = adapter.getRemoteDevice(address)
                    socket = device.createRfcommSocketToServiceRecord(btAppUuid)
                    adapter.cancelDiscovery()
                    socket.connect()
                    val cleanB64 = base64Data.substringAfter("base64,", base64Data)
                    val payloadBytes = Base64.decode(cleanB64, Base64.DEFAULT)
                    val safeName = filename.replace(Regex("[^a-zA-Z0-9._ -]"), "_").toByteArray(Charsets.UTF_8)
                    val dos = DataOutputStream(BufferedOutputStream(socket.outputStream))
                    dos.writeBytes("SSBT")
                    dos.writeShort(safeName.size.coerceAtMost(255))
                    dos.write(safeName, 0, safeName.size.coerceAtMost(255))
                    dos.writeLong(payloadBytes.size.toLong())
                    dos.write(payloadBytes)
                    dos.flush()
                    val idLit = JSONObject.quote(callbackId)
                    runOnUiThread {
                        webView.evaluateJavascript(
                            "window.__slateBtSendCallback && window.__slateBtSendCallback($idLit, true, '');",
                            null
                        )
                    }
                } catch (e: Exception) {
                    val idLit = JSONObject.quote(callbackId)
                    val errLit = JSONObject.quote(e.message ?: "Bluetooth send failed (ensure receiver is listening)")
                    runOnUiThread {
                        webView.evaluateJavascript(
                            "window.__slateBtSendCallback && window.__slateBtSendCallback($idLit, false, $errLit);",
                            null
                        )
                    }
                } finally {
                    try { socket?.close() } catch (_: Exception) {}
                }
            }.start()
        }

        @JavascriptInterface
        fun scanBluetoothInbox(): String {
            val arr = JSONArray()
            val allowed = setOf("pdf", "txt", "md", "json")
            val seenPaths = mutableSetOf<String>()
            val inboxPath = try { getBluetoothInboxDir().canonicalPath } catch (_: Exception) { "" }

            for (dir in discoverBluetoothInboxDirs()) {
                val files = dir.listFiles()?.sortedByDescending { it.lastModified() } ?: continue
                for (f in files) {
                    if (!f.isFile || f.name.startsWith(".")) continue
                    val ext = f.extension.lowercase()
                    if (!allowed.contains(ext)) continue
                    val canon = try { f.canonicalPath } catch (_: Exception) { f.absolutePath }
                    if (!seenPaths.add(canon)) continue
                    val sourceLabel = if (inboxPath.isNotEmpty() && canon.startsWith(inboxPath)) {
                        "Direct Bluetooth Transfer"
                    } else {
                        "Bluetooth Received (${dir.name})"
                    }
                    arr.put(
                        JSONObject()
                            .put("name", f.name.replace(Regex("^\\d{13}_"), ""))
                            .put("path", f.absolutePath)
                            .put("size", f.length())
                            .put("ext", ext)
                            .put("lastModified", f.lastModified())
                            .put("source", sourceLabel)
                    )
                }
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun readBluetoothFileBase64(filePath: String): String {
            return try {
                val file = File(filePath)
                if (!file.exists() || !file.isFile || !isAllowedBluetoothFile(file)) {
                    return JSONObject().put("ok", false).put("error", "Access denied or Bluetooth file not found").toString()
                }
                val maxBytes = 32L * 1024L * 1024L
                if (file.length() > maxBytes) {
                    return JSONObject().put("ok", false).put("error", "File exceeds 32 MB limit for 3 GB tablets").toString()
                }
                val bytes = FileInputStream(file).use { it.readBytes() }
                val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                JSONObject().put("ok", true).put("base64", b64).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("error", e.message ?: "Bluetooth read failed").toString()
            }
        }

        @JavascriptInterface
        fun isDigitalInkSupported(): Boolean {
            return true
        }

        @JavascriptInterface
        fun isDigitalInkModelDownloaded(langTag: String, callbackId: String) {
            val model = buildDigitalInkModel(langTag)
            if (model == null) {
                dispatchInkResult(callbackId, JSONObject().put("ok", false).put("downloaded", false).put("error", "Unsupported language tag"))
                return
            }
            RemoteModelManager.getInstance().isModelDownloaded(model)
                .addOnSuccessListener { downloaded ->
                    dispatchInkResult(callbackId, JSONObject().put("ok", true).put("downloaded", downloaded))
                }
                .addOnFailureListener { e ->
                    dispatchInkResult(callbackId, JSONObject().put("ok", false).put("downloaded", false).put("error", e.message ?: "Check failed"))
                }
        }

        @JavascriptInterface
        fun downloadDigitalInkModel(langTag: String, callbackId: String) {
            val model = buildDigitalInkModel(langTag)
            if (model == null) {
                dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", "Unsupported language tag"))
                return
            }
            val conditions = DownloadConditions.Builder().build()
            RemoteModelManager.getInstance().download(model, conditions)
                .addOnSuccessListener {
                    dispatchInkResult(callbackId, JSONObject().put("ok", true).put("downloaded", true))
                }
                .addOnFailureListener { e ->
                    dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", e.message ?: "Download failed"))
                }
        }

        @JavascriptInterface
        fun deleteDigitalInkModel(langTag: String, callbackId: String) {
            val model = buildDigitalInkModel(langTag)
            if (model == null) {
                dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", "Unsupported language tag"))
                return
            }
            if (cachedInkTag == langTag) {
                cachedInkRecognizer?.close()
                cachedInkRecognizer = null
                cachedInkTag = null
            }
            RemoteModelManager.getInstance().deleteDownloadedModel(model)
                .addOnSuccessListener {
                    dispatchInkResult(callbackId, JSONObject().put("ok", true).put("downloaded", false))
                }
                .addOnFailureListener { e ->
                    dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", e.message ?: "Delete failed"))
                }
        }

        @JavascriptInterface
        fun recognizeDigitalInk(
            strokesJson: String,
            writingWidth: Float,
            writingHeight: Float,
            langTag: String,
            callbackId: String
        ) {
            val model = buildDigitalInkModel(langTag)
            if (model == null) {
                dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", "Unsupported language tag"))
                return
            }
            RemoteModelManager.getInstance().isModelDownloaded(model)
                .addOnSuccessListener { downloaded ->
                    if (!downloaded) {
                        dispatchInkResult(callbackId, JSONObject().put("ok", false).put("needsDownload", true).put("error", "Digital Ink model not downloaded"))
                        return@addOnSuccessListener
                    }
                    try {
                        val strokeArr = JSONArray(strokesJson)
                        val inkBuilder = Ink.builder()
                        for (i in 0 until strokeArr.length()) {
                            val pts = strokeArr.getJSONArray(i)
                            if (pts.length() == 0) continue
                            val sb = Ink.Stroke.builder()
                            for (j in 0 until pts.length()) {
                                val pt = pts.getJSONObject(j)
                                sb.addPoint(
                                    Ink.Point.create(
                                        pt.getDouble("x").toFloat(),
                                        pt.getDouble("y").toFloat(),
                                        pt.getLong("t")
                                    )
                                )
                            }
                            inkBuilder.addStroke(sb.build())
                        }
                        val ink = inkBuilder.build()
                        val recognizer = getOrCreateInkRecognizer(langTag, model)
                        val safeW = if (writingWidth > 1f) writingWidth else 1400f
                        val safeH = if (writingHeight > 1f) writingHeight else 1000f
                        val recContext = RecognitionContext.builder()
                            .setWritingArea(WritingArea(safeW, safeH))
                            .build()

                        recognizer.recognize(ink, recContext)
                            .addOnSuccessListener { result ->
                                val candsJson = JSONArray()
                                result.candidates.take(5).forEach { cand ->
                                    candsJson.put(cand.text)
                                }
                                val topText = result.candidates.firstOrNull()?.text ?: ""
                                dispatchInkResult(
                                    callbackId,
                                    JSONObject()
                                        .put("ok", true)
                                        .put("text", topText)
                                        .put("candidates", candsJson)
                                )
                            }
                            .addOnFailureListener { e ->
                                dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", e.message ?: "Recognition failed"))
                            }
                    } catch (e: Exception) {
                        dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", e.message ?: "Invalid stroke payload"))
                    }
                }
                .addOnFailureListener { e ->
                    dispatchInkResult(callbackId, JSONObject().put("ok", false).put("error", e.message ?: "Model check failed"))
                }
        }

        @JavascriptInterface
        fun isBiometricSupported(): String {
            return try {
                val mgr = BiometricManager.from(this@MainActivity)
                val status = mgr.canAuthenticate(
                    BiometricManager.Authenticators.BIOMETRIC_STRONG or
                        BiometricManager.Authenticators.BIOMETRIC_WEAK
                )
                val supported = status == BiometricManager.BIOMETRIC_SUCCESS ||
                    status == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
                val enrolled = status == BiometricManager.BIOMETRIC_SUCCESS
                val reason = when (status) {
                    BiometricManager.BIOMETRIC_SUCCESS -> "ready"
                    BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "none_enrolled"
                    BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "no_hardware"
                    BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE -> "hw_unavailable"
                    else -> "unavailable"
                }
                JSONObject()
                    .put("supported", supported)
                    .put("enrolled", enrolled)
                    .put("status", reason)
                    .toString()
            } catch (_: Exception) {
                JSONObject()
                    .put("supported", false)
                    .put("enrolled", false)
                    .put("status", "error")
                    .toString()
            }
        }

        @JavascriptInterface
        fun authenticateBiometric(callbackId: String, title: String, subtitle: String) {
            runOnUiThread {
                val mgr = BiometricManager.from(this@MainActivity)
                val canAuth = mgr.canAuthenticate(
                    BiometricManager.Authenticators.BIOMETRIC_STRONG or
                        BiometricManager.Authenticators.BIOMETRIC_WEAK
                )
                if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
                    dispatchBiometricResult(
                        callbackId,
                        JSONObject()
                            .put("ok", false)
                            .put("unavailable", true)
                            .put("failedCount", 1)
                            .put("error", "Fingerprint not enrolled or unavailable on device")
                    )
                    return@runOnUiThread
                }

                try {
                    activeBiometricPrompt?.cancelAuthentication()
                } catch (_: Exception) {
                }

                var failCount = 0
                val settled = java.util.concurrent.atomic.AtomicBoolean(false)
                val executor = ContextCompat.getMainExecutor(this@MainActivity)

                val prompt = BiometricPrompt(
                    this@MainActivity,
                    executor,
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                            if (!settled.compareAndSet(false, true)) return
                            activeBiometricPrompt = null
                            dispatchBiometricResult(
                                callbackId,
                                JSONObject().put("ok", true).put("method", "native_biometric")
                            )
                        }

                        override fun onAuthenticationFailed() {
                            failCount += 1
                            if (failCount >= 2 && settled.compareAndSet(false, true)) {
                                try {
                                    activeBiometricPrompt?.cancelAuthentication()
                                } catch (_: Exception) {
                                }
                                activeBiometricPrompt = null
                                dispatchBiometricResult(
                                    callbackId,
                                    JSONObject()
                                        .put("ok", false)
                                        .put("failedCount", failCount)
                                        .put("redirectPassword", true)
                                        .put("error", "Fingerprint failed twice")
                                )
                            }
                        }

                        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                            if (!settled.compareAndSet(false, true)) return
                            activeBiometricPrompt = null
                            val isUsePassword = errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                            val isLockout = errorCode == BiometricPrompt.ERROR_LOCKOUT ||
                                errorCode == BiometricPrompt.ERROR_LOCKOUT_PERMANENT
                            dispatchBiometricResult(
                                callbackId,
                                JSONObject()
                                    .put("ok", false)
                                    .put("usePassword", isUsePassword)
                                    .put("failedCount", if (isLockout) 2 else failCount)
                                    .put("redirectPassword", isLockout || failCount >= 2)
                                    .put("error", errString.toString())
                            )
                        }
                    }
                )

                activeBiometricPrompt = prompt
                val promptInfo = BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title.ifBlank { "Unlock Slate" })
                    .setSubtitle(subtitle.ifBlank { "Scan fingerprint (2 failures switch to password)" })
                    .setNegativeButtonText("Use Password")
                    .setAllowedAuthenticators(
                        BiometricManager.Authenticators.BIOMETRIC_STRONG or
                            BiometricManager.Authenticators.BIOMETRIC_WEAK
                    )
                    .build()

                prompt.authenticate(promptInfo)
            }
        }

        @JavascriptInterface
        fun cancelBiometricPrompt() {
            runOnUiThread {
                try {
                    activeBiometricPrompt?.cancelAuthentication()
                } catch (_: Exception) {
                }
                activeBiometricPrompt = null
            }
        }

        @JavascriptInterface
        fun openFingerprintEnrollerApp(): Boolean {
            return try {
                val companionIntent = packageManager.getLaunchIntentForPackage("com.studyspace.fingerprintsetup")
                if (companionIntent != null) {
                    companionIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(companionIntent)
                    return true
                }
                val enrollIntent = when {
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.R -> {
                        Intent(Settings.ACTION_BIOMETRIC_ENROLL).apply {
                            putExtra(
                                Settings.EXTRA_BIOMETRIC_AUTHENTICATORS_ALLOWED,
                                BiometricManager.Authenticators.BIOMETRIC_STRONG or
                                    BiometricManager.Authenticators.BIOMETRIC_WEAK
                            )
                        }
                    }
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> {
                        @Suppress("DEPRECATION")
                        Intent(Settings.ACTION_FINGERPRINT_ENROLL)
                    }
                    else -> {
                        Intent(Settings.ACTION_SECURITY_SETTINGS)
                    }
                }
                enrollIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(enrollIntent)
                true
            } catch (_: Exception) {
                try {
                    val fallback = Intent(Settings.ACTION_SECURITY_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(fallback)
                    true
                } catch (_: Exception) {
                    false
                }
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
            if (Build.VERSION.SDK_INT >= 33) {
                try {
                    val m = this::class.java.getMethod(
                        "setStylusHandwritingEnabled",
                        Boolean::class.javaPrimitiveType
                    )
                    m.invoke(this, false)
                } catch (_: Exception) {
                    // Method not present on this Android WebView build
                }
            }
        }

        val inspectStylusMotion: (MotionEvent) -> Unit = { ev ->
            var hasStylus = false
            var isEraser = false
            val count = ev.pointerCount
            for (i in 0 until count) {
                val tt = ev.getToolType(i)
                if (tt == MotionEvent.TOOL_TYPE_STYLUS) {
                    hasStylus = true
                } else if (tt == MotionEvent.TOOL_TYPE_ERASER) {
                    hasStylus = true
                    isEraser = true
                }
            }
            if (hasStylus) {
                val now = android.os.SystemClock.uptimeMillis()
                if (now - lastNativeStylusPingMs >= 160L || isEraser != lastNativeStylusEraser) {
                    lastNativeStylusPingMs = now
                    lastNativeStylusEraser = isEraser
                    val eraserFlag = if (isEraser) "true" else "false"
                    webView.evaluateJavascript(
                        "window.__slateNativeStylusSeen && window.__slateNativeStylusSeen($eraserFlag);",
                        null
                    )
                }
            }
        }

        webView.setOnTouchListener { _, event ->
            inspectStylusMotion(event)
            false
        }
        webView.setOnGenericMotionListener { _, event ->
            inspectStylusMotion(event)
            false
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
                    } else if (path.endsWith(".wasm")) {
                        response.mimeType = "application/wasm"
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

                val acceptTypes = fileChooserParams?.acceptTypes
                val prefersImage = acceptTypes != null &&
                    acceptTypes.any { it.startsWith("image/") } &&
                    acceptTypes.none { it == "*/*" || it.contains("pdf") }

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
        stageIncomingIntentUri(intent)

        addOnNewIntentListener { newIntent: Intent ->
            setIntent(newIntent)
            stageIncomingIntentUri(newIntent)
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.post {
                webView.evaluateJavascript(
                    "window.__slateBiometricStatusChanged && window.__slateBiometricStatusChanged();",
                    null
                )
            }
        }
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

    override fun onDestroy() {
        btServerRunning = false
        try { btServerSocket?.close() } catch (_: Exception) {}
        btServerSocket = null
        cachedInkRecognizer?.close()
        cachedInkRecognizer = null
        super.onDestroy()
    }
}
