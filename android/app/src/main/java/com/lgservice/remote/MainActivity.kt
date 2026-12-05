package com.lgservice.remote

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.hardware.ConsumerIrManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var irManager: ConsumerIrManager? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.statusBarColor = Color.parseColor("#0C0E12")
        window.navigationBarColor = Color.parseColor("#101318")

        irManager = getSystemService(Context.CONSUMER_IR_SERVICE) as? ConsumerIrManager

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0C0E12"))
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            }

            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    // Keep navigation confined to bundled app assets
                    return request.url.host != "appassets.androidplatform.net"
                }
            }

            addJavascriptInterface(AndroidIrBridge(this@MainActivity, irManager), "AndroidIrBridge")
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    override fun onDestroy() {
        webView.removeJavascriptInterface("AndroidIrBridge")
        webView.destroy()
        super.onDestroy()
    }

    class AndroidIrBridge(
        private val context: Context,
        private val irManager: ConsumerIrManager?
    ) {

        @JavascriptInterface
        fun hasIrEmitter(): Boolean {
            return try {
                irManager?.hasIrEmitter() == true
            } catch (_: Throwable) {
                false
            }
        }

        @JavascriptInterface
        fun getDeviceModel(): String {
            val manufacturer = Build.MANUFACTURER?.trim().orEmpty()
            val model = Build.MODEL?.trim().orEmpty()
            return if (model.startsWith(manufacturer, ignoreCase = true)) {
                model
            } else {
                "$manufacturer $model".trim()
            }
        }

        @JavascriptInterface
        fun transmit(carrierFrequencyHz: Int, patternCsv: String): Boolean {
            val manager = irManager ?: return false
            if (!manager.hasIrEmitter()) return false

            // Validate carrier frequency (typical IR range 20 kHz – 60 kHz)
            if (carrierFrequencyHz !in 20000..60000) return false
            if (patternCsv.isBlank() || patternCsv.length > 4096) return false

            val tokens = patternCsv.split(",")
            if (tokens.isEmpty() || tokens.size > 256) return false

            val pattern = IntArray(tokens.size)
            for (i in tokens.indices) {
                val us = tokens[i].trim().toIntOrNull() ?: return false
                if (us <= 0 || us > 200_000) return false
                pattern[i] = us
            }

            return try {
                manager.transmit(carrierFrequencyHz, pattern)
                true
            } catch (_: Throwable) {
                false
            }
        }

        @JavascriptInterface
        fun vibrate(durationMs: Int) {
            val safeMs = durationMs.coerceIn(5, 80).toLong()
            try {
                val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                    vm?.defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                }
                vibrator?.vibrate(
                    VibrationEffect.createOneShot(safeMs, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } catch (_: Throwable) {
                // Ignore vibration restrictions
            }
        }
    }
}
