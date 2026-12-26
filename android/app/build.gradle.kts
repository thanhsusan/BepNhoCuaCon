plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val versionText = rootProject.file("../version.json").let { if (it.exists()) it.readText() else "" }
fun jsonInt(text: String, key: String, fallback: Int): Int =
    Regex("\"$key\"\\s*:\\s*(\\d+)").find(text)?.groupValues?.get(1)?.toIntOrNull() ?: fallback
fun jsonStr(text: String, key: String, fallback: String): String =
    Regex("\"$key\"\\s*:\\s*\"([^\"]+)\"").find(text)?.groupValues?.get(1) ?: fallback

android {
    namespace = "vn.giadinh.bepnhocuacon"
    compileSdk = 35

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "vn.giadinh.bepnhocuacon"
        minSdk = 26
        targetSdk = 35
        versionCode = jsonInt(versionText, "appVersionCode", 1)
        versionName = jsonStr(versionText, "appVersionName", "1.0.0")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
