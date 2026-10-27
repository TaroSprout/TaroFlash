import AVFoundation
import Capacitor

@objc(AudioSessionPlugin)
public class AudioSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AudioSessionPlugin"
    public let jsName = "AudioSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setCategory", returnType: CAPPluginReturnPromise)
    ]

    @objc func setCategory(_ call: CAPPluginCall) {
        let session = AVAudioSession.sharedInstance()
        do {
            if call.getString("mode") == "playback" {
                try session.setCategory(.playback, mode: .spokenAudio)
            } else {
                try session.setCategory(.ambient, mode: .default)
            }
            try session.setActive(true)
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }
}
