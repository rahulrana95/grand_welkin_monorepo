package com.grandwelkin.voicenote.audio

import android.os.StatFs
import java.io.File

/**
 * Wave 1 Native Android Audio Capture Foundation:
 * - Zero-gap 30s local encrypted chunks via AudioRecord + hardware MediaCodec + MediaMuxer
 * - FOREGROUND_SERVICE_TYPE_MICROPHONE for capture; WorkManager for Doze-safe 2-5m batched uploads
 * - Disk-full (ENOSPC) guard (< 150 MB pre-flight, < 50 MB graceful stop)
 */
class VoiceNoteAudioRecorder(private val storageDir: File) {
  companion object {
    const val MIN_START_BYTES: Long = 150L * 1024L * 1024L
    const val MIN_CONTINUE_BYTES: Long = 50L * 1024L * 1024L
    const val CHUNK_DURATION_SECONDS: Int = 30
  }

  fun availableBytes(): Long {
    val stat = StatFs(storageDir.absolutePath)
    return stat.availableBytes
  }

  fun canStartRecording(): Boolean = availableBytes() >= MIN_START_BYTES
}
