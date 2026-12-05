# Keep JavaScript bridge methods exposed to the local WebView UI
-keepclassmembers class com.lgservice.remote.MainActivity$AndroidIrBridge {
    @android.webkit.JavascriptInterface <methods>;
}
