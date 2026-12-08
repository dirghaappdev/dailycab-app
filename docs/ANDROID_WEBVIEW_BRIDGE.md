# Android WebView Device Email Bridge

Browsers on Android block plain websites from reading Google accounts silently for privacy. DailyCab supports:

1. **Android Chrome / Gboard Autofill (`autocomplete`)** out of the box on Create Account (`name`, `tel`, `email`, `address-level2`).
2. **Android WebView Native Bridge (`DailyCabNativeBridge`)** when you wrap `https://dirghaappdev.github.io/dailycab-app/portal.html` inside an Android app.

---

## Option A: Expose a `@JavascriptInterface` on Android `WebView`

```kotlin
import android.accounts.AccountManager
import android.content.Context
import android.util.Patterns
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject

class DailyCabAndroidBridge(private val context: Context) {

    @JavascriptInterface
    fun getSignedInEmail(): String {
        val manager = AccountManager.get(context)
        val accounts = manager.getAccountsByType("com.google")
        val gmail = accounts.firstOrNull { Patterns.EMAIL_ADDRESS.matcher(it.name).matches() }
        return gmail?.name ?: ""
    }

    @JavascriptInterface
    fun getDeviceAccount(): String {
        val obj = JSONObject()
        obj.put("email", getSignedInEmail())
        return obj.toString()
    }
}
```

Attach the bridge and optionally push after `onPageFinished`:

```kotlin
webView.settings.javaScriptEnabled = true
webView.settings.domStorageEnabled = true
webView.addJavascriptInterface(DailyCabAndroidBridge(this), "DailyCabAndroid")

// Optional: inject into already-loaded page
val email = DailyCabAndroidBridge(this).getSignedInEmail()
if (email.isNotBlank()) {
    webView.evaluateJavascript(
        "window.DailyCabNativeBridge && window.DailyCabNativeBridge.setDeviceEmail('${email}');",
        null
    )
}
```

> Note: On Android 8+ (API 26+), `AccountManager.getAccountsByType("com.google")` works best when combined with `AccountManager.newChooseAccountIntent(...)` or Android's **Credential Manager** (`GetGoogleIdOption`) / runtime `GET_ACCOUNTS` permission.
