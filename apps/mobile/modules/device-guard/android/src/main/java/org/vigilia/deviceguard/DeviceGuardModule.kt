package org.vigilia.deviceguard

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.KeyStore
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val PROVIDER = "AndroidKeyStore"

/** Nom de la clé dans le Keystore. Le changer rendrait illisibles toutes les notes déjà écrites. */
private const val KEY_NAME = "vigilia-vault"
private const val KEY_BITS = 256
private const val TRANSFORMATION = "AES/GCM/NoPadding"
private const val NONCE_BYTES = 12
private const val TAG_BYTES = 16

/** Le téléphone n'a pas répondu, ou pas comme prévu. Ni message ni cause : ils parleraient du téléphone. */
private class DeviceGuardFailure : CodedException("ERR_DEVICE_GUARD_FAILURE", "Keystore", null)

/** La marque ne convient pas : bloc abîmé, ou emballé par une autre clé. Même mot que dans contract.ts. */
private class DeviceGuardRefusal : CodedException("ERR_DEVICE_GUARD_REFUSAL", "Keystore", null)

/**
 * Clé AES-256 du Keystore qui emballe celle du carnet (ADR 0013, section 6). Contrat et mots : contract.ts.
 *
 * Lire n'efface et ne crée jamais rien. Une panne est une erreur, jamais une absence, sauf quand le téléphone lui-même dit
 * « absente » : Android 11 et avant le font parfois. Expo exécute ces fonctions l'une après l'autre, hors de l'écran.
 */
class DeviceGuardModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DeviceGuard")

    AsyncFunction("wrapAsync") { clear: ByteArray, mayCreateKey: Boolean ->
      try {
        answer { wrap(clear, mayCreateKey) }
      } finally {
        clear.fill(0)
      }
    }

    AsyncFunction("unwrapAsync") { wrapped: ByteArray ->
      answer { unwrap(wrapped) }
    }

    AsyncFunction("destroyKeyAsync") {
      answer {
        openKeyStore().deleteEntry(KEY_NAME)
        // Android 9 peut se taire sur une clé née sous Android 7 ou 8, et la garder.
        if (findKey() != null) throw DeviceGuardFailure()
      }
    }
  }

  private fun wrap(clear: ByteArray, mayCreateKey: Boolean): ByteArray? {
    val key = findKey() ?: if (mayCreateKey) createKey() else return null
    val cipher = Cipher.getInstance(TRANSFORMATION)
    // Sans nonce donné : le Keystore le tire, et refuserait celui de l'app.
    cipher.init(Cipher.ENCRYPT_MODE, key)
    val nonce = cipher.iv
    check(nonce.size == NONCE_BYTES)
    return nonce + cipher.doFinal(clear)
  }

  private fun unwrap(wrapped: ByteArray): ByteArray? {
    val key = findKey() ?: return null
    if (wrapped.size < NONCE_BYTES + TAG_BYTES) throw DeviceGuardRefusal()
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BYTES * 8, wrapped, 0, NONCE_BYTES))
    return cipher.doFinal(wrapped, NONCE_BYTES, wrapped.size - NONCE_BYTES)
  }

  private fun openKeyStore(): KeyStore = KeyStore.getInstance(PROVIDER).apply { load(null) }

  /** `getKey`, jamais `containsAlias` : pendant une panne, celui-ci répond « absente ». */
  private fun findKey(): SecretKey? = when (val key = openKeyStore().getKey(KEY_NAME, null)) {
    null -> null
    is SecretKey -> key
    else -> throw DeviceGuardFailure()
  }

  /** Liée ni à l'empreinte, ni au visage, ni au code : en ajouter ou en changer ne la détruit pas (ADR 0013, section 12). */
  private fun createKey(): SecretKey {
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
    generator.init(
      KeyGenParameterSpec.Builder(KEY_NAME, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setKeySize(KEY_BITS)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .build(),
    )
    return generator.generateKey()
  }

  /** Rend la réponse, ou une erreur qui ne dit rien du téléphone. */
  private fun <T> answer(work: () -> T): T = try {
    work()
  } catch (failure: CodedException) {
    throw failure
  } catch (_: AEADBadTagException) {
    throw DeviceGuardRefusal()
  } catch (_: Exception) {
    throw DeviceGuardFailure()
  }
}
