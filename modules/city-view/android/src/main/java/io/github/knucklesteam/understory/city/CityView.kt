package io.github.knucklesteam.understory.city

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.ByteArrayInputStream

private const val HOST = "appassets.androidplatform.net"
private const val ORIGIN = "https://$HOST"

/** The bundled city page; the address leads only into the app's own files. */
internal const val CITY_PAGE = "$ORIGIN/assets/city/embed/index.html"

/**
 * The bundled city page (UNDERSTORY-SURFACES-R008.1, R008.2).
 *
 * Android runs no worker and answers no fetch for a `file:` address. The page
 * therefore opens under the system's reserved asset address, which this view answers
 * from the app's files. Every other request is refused here, so the page reaches
 * arbora only through the messages that the app answers.
 */
@SuppressLint("SetJavaScriptEnabled")
class CityView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onAsked by EventDispatcher<Map<String, String>>()
  val onLink by EventDispatcher<Map<String, String>>()
  val onStopped by EventDispatcher<Map<String, String>>()

  private val files = WebViewAssetLoader.Builder()
    .setDomain(HOST)
    .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
    .build()

  private val page = WebView(context).apply {
    layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
    setBackgroundColor(Color.BLACK)
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    settings.allowFileAccess = false
    settings.allowContentAccess = false
    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
    webViewClient = Client()
  }

  private var opened = false

  init {
    addView(page)
  }

  /** Open the page once, with the host's script in front of its own code. */
  fun open(hostScript: String) {
    if (opened) return
    val able = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) &&
      WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
    if (!able) {
      onStopped(mapOf("reason" to "old"))
      return
    }
    opened = true
    WebViewCompat.addWebMessageListener(page, "understoryCity", setOf(ORIGIN)) { _, message, _, mainFrame, _ ->
      val words = message.data
      if (mainFrame && words != null) onAsked(mapOf("message" to words))
    }
    WebViewCompat.addDocumentStartJavaScript(page, hostScript, setOf(ORIGIN))
    page.loadUrl(CITY_PAGE)
  }

  /** Give the page the answer to one of its questions. */
  fun answer(script: String) {
    page.evaluateJavascript(script, null)
  }

  /** The screen is gone: the page's workers and its graphics end with it. */
  fun close() {
    removeView(page)
    page.destroy()
  }

  private inner class Client : WebViewClient() {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
      when (request.url.scheme) {
        "data", "blob" -> null
        else -> files.shouldInterceptRequest(request.url) ?: refused()
      }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
      val url = request.url.toString()
      if (url == CITY_PAGE) return false
      onLink(mapOf("url" to url))
      return true
    }

    override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
      onStopped(mapOf("reason" to "memory"))
      return true
    }
  }
}

private fun refused() =
  WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
