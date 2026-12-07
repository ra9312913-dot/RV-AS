package com.studyspace.fingerprintsetup

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat

class EnrollActivity : AppCompatActivity() {

    private lateinit var statusBadge: TextView
    private lateinit var statusDetail: TextView
    private lateinit var testResultText: TextView
    private lateinit var btnRegister: Button
    private lateinit var btnTest: Button
    private lateinit var btnOpenSlate: Button

    private val enrollLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            refreshStatus()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val bgSlate = Color.parseColor("#ECECEA")
        val cardBg = Color.parseColor("#F9F9F7")
        val inkColor = Color.parseColor("#0C0C0C")
        val muteColor = Color.parseColor("#6A6A64")
        val orangeColor = Color.parseColor("#FF6B1A")
        val lineColor = Color.parseColor("#D4D4CE")

        val scroll = ScrollView(this).apply {
            setBackgroundColor(bgSlate)
            isFillViewport = true
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(20), dp(28), dp(20), dp(28))
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(22), dp(22), dp(22))
            background = GradientDrawable().apply {
                setColor(cardBg)
                cornerRadius = dp(20).toFloat()
                setStroke(dp(1), lineColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }

        val kicker = TextView(this).apply {
            text = "COMPANION SETUP APP"
            setTextColor(orangeColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            letterSpacing = 0.12f
        }

        val title = TextView(this).apply {
            text = "Slate Fingerprint"
            setTextColor(inkColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
            typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
            setPadding(0, dp(4), 0, dp(6))
        }

        val desc = TextView(this).apply {
            text = "Register and test your fingerprint in this dedicated setup app. Once registered, Slate opens automatically when you place your finger on the sensor."
            setTextColor(muteColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setPadding(0, 0, 0, dp(16))
        }

        val statusBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F1F1EE"))
                cornerRadius = dp(14).toFloat()
                setStroke(dp(1), lineColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }

        statusBadge = TextView(this).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(inkColor)
        }
        statusDetail = TextView(this).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(muteColor)
            setPadding(0, dp(4), 0, 0)
        }
        statusBox.addView(statusBadge)
        statusBox.addView(statusDetail)

        btnRegister = makeButton("1. Register Fingerprint", orangeColor, Color.WHITE) {
            launchOsFingerprintRegistration()
        }
        btnTest = makeButton("2. Test Fingerprint Scan", inkColor, Color.WHITE) {
            runBiometricTest()
        }
        btnOpenSlate = makeButton("3. Open Slate Workspace", cardBg, inkColor, strokeColor = lineColor) {
            launchSlateApp()
        }

        testResultText = TextView(this).apply {
            visibility = View.GONE
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(8)
            }
        }

        card.addView(kicker)
        card.addView(title)
        card.addView(desc)
        card.addView(statusBox)
        card.addView(btnRegister)
        card.addView(btnTest)
        card.addView(btnOpenSlate)
        card.addView(testResultText)

        root.addView(card)
        scroll.addView(root)
        setContentView(scroll)
    }

    override fun onResume() {
        super.onResume()
        refreshStatus()
    }

    private fun refreshStatus() {
        val mgr = BiometricManager.from(this)
        val res = mgr.canAuthenticate(
            BiometricManager.Authenticators.BIOMETRIC_STRONG or
                BiometricManager.Authenticators.BIOMETRIC_WEAK
        )
        when (res) {
            BiometricManager.BIOMETRIC_SUCCESS -> {
                statusBadge.text = "READY: Fingerprint Enrolled"
                statusBadge.setTextColor(Color.parseColor("#15803D"))
                statusDetail.text = "Your finger is registered on this device. You can test it below or open Slate directly."
                btnTest.isEnabled = true
                btnTest.alpha = 1f
            }
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> {
                statusBadge.text = "SETUP NEEDED: No Fingerprint Registered"
                statusBadge.setTextColor(Color.parseColor("#FF6B1A"))
                statusDetail.text = "Tap '1. Register Fingerprint' to enroll your finger on this tablet."
                btnTest.isEnabled = false
                btnTest.alpha = 0.5f
            }
            else -> {
                statusBadge.text = "UNAVAILABLE: Sensor Not Found"
                statusBadge.setTextColor(Color.parseColor("#C63D2B"))
                statusDetail.text = "This tablet does not report an active fingerprint sensor. Use Password unlock in Slate."
                btnTest.isEnabled = false
                btnTest.alpha = 0.5f
            }
        }
    }

    private fun launchOsFingerprintRegistration() {
        val intent = when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.R -> {
                Intent(Settings.ACTION_BIOMETRIC_ENROLL).apply {
                    putExtra(
                        Settings.EXTRA_BIOMETRIC_AUTHENTICATORS_ALLOWED,
                        android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG or
                            android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
                    )
                }
            }
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> {
                @Suppress("DEPRECATION")
                Intent(Settings.ACTION_FINGERPRINT_ENROLL)
            }
            else -> Intent(Settings.ACTION_SECURITY_SETTINGS)
        }
        try {
            enrollLauncher.launch(intent)
        } catch (_: Exception) {
            try {
                enrollLauncher.launch(Intent(Settings.ACTION_SECURITY_SETTINGS))
            } catch (_: Exception) {
                showMessage("Open tablet Settings > Security > Fingerprint manually.", error = true)
            }
        }
    }

    private fun runBiometricTest() {
        val executor = ContextCompat.getMainExecutor(this)
        val prompt = BiometricPrompt(
            this,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    showMessage("Verified! Opening Slate will now unlock automatically when you touch the sensor.", error = false)
                }

                override fun onAuthenticationFailed() {
                    showMessage("Finger did not match. Try placing your registered finger squarely on the sensor.", error = true)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    showMessage("Verification cancelled: $errString", error = true)
                }
            }
        )
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Test Registered Fingerprint")
            .setSubtitle("Place your finger on the sensor to confirm")
            .setNegativeButtonText("Close")
            .setAllowedAuthenticators(
                BiometricManager.Authenticators.BIOMETRIC_STRONG or
                    BiometricManager.Authenticators.BIOMETRIC_WEAK
            )
            .build()
        prompt.authenticate(info)
    }

    private fun launchSlateApp() {
        val launch = packageManager.getLaunchIntentForPackage("com.studyspace.offline")
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            startActivity(launch)
        } else {
            showMessage("Install Slate.apk first, then tap Open Slate Workspace.", error = true)
        }
    }

    private fun showMessage(msg: String, error: Boolean) {
        testResultText.visibility = View.VISIBLE
        testResultText.text = msg
        testResultText.setTextColor(
            Color.parseColor(if (error) "#C63D2B" else "#15803D")
        )
        testResultText.background = GradientDrawable().apply {
            setColor(Color.parseColor(if (error) "#FEE2E2" else "#DCFCE7"))
            cornerRadius = dp(12).toFloat()
        }
    }

    private fun makeButton(
        label: String,
        bgColor: Int,
        fgColor: Int,
        strokeColor: Int? = null,
        onClick: () -> Unit
    ): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(fgColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            background = GradientDrawable().apply {
                setColor(bgColor)
                cornerRadius = dp(14).toFloat()
                if (strokeColor != null) setStroke(dp(1), strokeColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }
}
