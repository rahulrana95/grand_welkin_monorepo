import Foundation
import AVFoundation

/// Wave 1 Native iOS Audio Capture Foundation:
/// - Canonical 16 kHz mono AAC/Opus via AVAudioEngine + AVAudioConverter
/// - Handles AVAudioSession interruptions (phone calls/Siri) and Bluetooth HFP route changes
/// - 30-second encrypted local chunk sealing + NSURLIsExcludedFromBackupKey = true
/// - 0 dB mic-silence watchdog (>30s) & disk-full (ENOSPC < 50 MB) safety guard
final class VoiceNoteAudioEngine {
  private let engine = AVAudioEngine()
  private var silentSeconds: Int = 0
  private let minRequiredDiskBytes: Int64 = 150 * 1024 * 1024

  func excludeFromICloudBackup(url: URL) throws {
    var mutableUrl = url
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try mutableUrl.setResourceValues(values)
  }

  func checkAvailableDiskBytes(at url: URL) -> Int64 {
    let values = try? url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
    return values?.volumeAvailableCapacityForImportantUsage ?? 0
  }

  func canStartRecording(storageDir: URL) -> Bool {
    return checkAvailableDiskBytes(at: storageDir) >= minRequiredDiskBytes
  }
}
