-keepattributes *Annotation*
-dontwarn kotlinx.serialization.**
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.pfm.app.model.**$$serializer { *; }
-keepclassmembers class com.pfm.app.model.** {
    *** Companion;
}
