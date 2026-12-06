import Foundation
import AVFoundation
import MediaPlayer
import Capacitor

/**
 * 原生音频引擎（iOS）
 *
 * AVPlayer 负责解码（m3u8 / mp3 / aac），AVAudioSession 设为 playback 使锁屏后继续播放，
 * MPNowPlayingInfoCenter 把标题、封面、进度推给锁屏与控制中心，
 * MPRemoteCommandCenter 接管耳机线控、蓝牙、车机的播放/暂停/切歌。
 */
final class NativeAudioEngine {

    static let shared = NativeAudioEngine()

    /// 事件回调：name 为 progress / stateChange，payload 为状态字典
    var onEvent: ((String, [String: Any]) -> Void)?

    private var player: AVPlayer?
    private var timeObserver: Any?
    private var endObserver: NSObjectProtocol?
    private var statusObservation: NSKeyValueObservation?
    private var lastPlaying = false

    private(set) var currentURL: String = ""
    private(set) var currentTitle: String = ""
    private(set) var currentArtist: String = ""
    private(set) var currentArtwork: String = ""

    private init() {}

    // MARK: - 播放控制

    func play(url: String, title: String, artist: String, artwork: String,
              positionMs: Int, autoPlay: Bool, completion: @escaping (Error?) -> Void) {
        guard let mediaURL = URL(string: url) else {
            completion(NSError(domain: "NativeAudio", code: -1,
                               userInfo: [NSLocalizedDescriptionKey: "无效的音频地址"]))
            return
        }
        activateSession()
        teardownPlayer()

        currentURL = url
        currentTitle = title
        currentArtist = artist
        currentArtwork = artwork

        let item = AVPlayerItem(url: mediaURL)
        let newPlayer = AVPlayer(playerItem: item)
        newPlayer.automaticallyWaitsToMinimizeStalling = true
        player = newPlayer

        if positionMs > 0 {
            newPlayer.seek(to: CMTime(value: CMTimeValue(positionMs), timescale: 1000))
        }

        observe(item: item, player: newPlayer)

        if autoPlay {
            newPlayer.play()
        }
        updateNowPlaying()
        completion(nil)
    }

    func pause() {
        player?.pause()
        pushState()
    }

    func resume() {
        activateSession()
        player?.play()
        pushState()
    }

    func seek(positionMs: Int) {
        player?.seek(to: CMTime(value: CMTimeValue(max(0, positionMs)), timescale: 1000))
    }

    func setRate(_ rate: Float) {
        player?.rate = rate
        updateNowPlaying()
    }

    func setVolume(_ volume: Float) {
        player?.volume = max(0, min(1, volume))
    }

    func stop() {
        teardownPlayer()
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        do {
            try AVAudioSession.sharedInstance().setActive(false,
                options: [.notifyOthersOnDeactivation])
        } catch {
            NSLog("NativeAudio: 停用音频会话失败 \(error)")
        }
        pushState()
    }

    // MARK: - 状态

    func snapshot() -> [String: Any] {
        guard let player = player, let item = player.currentItem else {
            return [
                "playing": false,
                "positionMs": 0,
                "durationMs": 0,
                "buffering": false,
                "src": currentURL,
                "rate": 1.0,
                "volume": 1.0,
                "title": currentTitle,
                "artist": currentArtist
            ]
        }
        let positionMs = Int(CMTimeGetSeconds(player.currentTime()) * 1000)
        let durationSeconds = CMTimeGetSeconds(item.duration)
        let durationMs = durationSeconds.isFinite ? Int(durationSeconds * 1000) : 0
        return [
            "playing": player.rate > 0,
            "positionMs": max(0, positionMs),
            "durationMs": durationMs,
            "buffering": item.isPlaybackLikelyToKeepUp == false && player.rate > 0,
            "src": currentURL,
            "rate": Double(player.rate == 0 ? (lastPlaying ? 1.0 : 0.0) : player.rate),
            "volume": Double(player.volume),
            "title": currentTitle,
            "artist": currentArtist
        ]
    }

    private func pushState() {
        onEvent?("stateChange", snapshot())
    }

    // MARK: - 系统集成

    private func activateSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .spokenAudio,
                                    options: [.allowAirPlay, .allowBluetoothA2DP])
            try session.setActive(true)
        } catch {
            NSLog("NativeAudio: 音频会话激活失败 \(error)")
        }
    }

    func setupRemoteCommands() {
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.isEnabled = true
        center.pauseCommand.isEnabled = true
        center.togglePlayPauseCommand.isEnabled = true
        center.nextTrackCommand.isEnabled = true
        center.previousTrackCommand.isEnabled = true
        center.changePlaybackPositionCommand.isEnabled = true

        center.playCommand.addTarget { [weak self] _ in
            self?.resume()
            self?.onEvent?("remoteCommand", ["action": "play"])
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            self?.pause()
            self?.onEvent?("remoteCommand", ["action": "pause"])
            return .success
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            guard let self = self else { return .commandFailed }
            if (self.player?.rate ?? 0) > 0 {
                self.pause()
                self.onEvent?("remoteCommand", ["action": "pause"])
            } else {
                self.resume()
                self.onEvent?("remoteCommand", ["action": "play"])
            }
            return .success
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            self?.onEvent?("remoteCommand", ["action": "next"])
            return .success
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            self?.onEvent?("remoteCommand", ["action": "prev"])
            return .success
        }
        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else {
                return .commandFailed
            }
            self?.seek(positionMs: Int(e.positionTime * 1000))
            return .success
        }

        NotificationCenter.default.addObserver(
            self, selector: #selector(handleInterruption(_:)),
            name: AVAudioSession.interruptionNotification, object: nil)
    }

    @objc private func handleInterruption(_ notification: Notification) {
        guard let info = notification.userInfo,
              let typeValue = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: typeValue) else { return }
        if type == .began {
            pause()
        } else if let optionsValue = info[AVAudioSessionInterruptionOptionKey] as? UInt,
                  AVAudioSession.InterruptionOptions(rawValue: optionsValue).contains(.shouldResume) {
            resume()
        }
    }

    // MARK: - 内部

    private func observe(item: AVPlayerItem, player: AVPlayer) {
        timeObserver = player.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.5, preferredTimescale: 1000), queue: .main
        ) { [weak self] _ in
            guard let self = self else { return }
            let state = self.snapshot()
            self.onEvent?("progress", state)
            let playing = (state["playing"] as? Bool) ?? false
            if playing != self.lastPlaying {
                self.lastPlaying = playing
                self.onEvent?("stateChange", state)
                self.updateNowPlaying()
            }
        }

        statusObservation = item.observe(\.status, options: [.new]) { [weak self] item, _ in
            guard let self = self else { return }
            if item.status == .readyToPlay {
                self.updateNowPlaying()
            } else if item.status == .failed {
                self.onEvent?("stateChange", self.snapshot())
            }
        }

        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main
        ) { [weak self] _ in
            guard let self = self else { return }
            self.player?.pause()
            self.onEvent?("stateChange", self.snapshot())
        }
    }

    private func teardownPlayer() {
        if let observer = timeObserver, let player = player {
            player.removeTimeObserver(observer)
        }
        timeObserver = nil
        statusObservation?.invalidate()
        statusObservation = nil
        if let endObserver = endObserver {
            NotificationCenter.default.removeObserver(endObserver)
        }
        endObserver = nil
        player?.pause()
        player = nil
    }

    private func updateNowPlaying() {
        guard let player = player else { return }
        let item = player.currentItem
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: currentTitle,
            MPMediaItemPropertyArtist: currentArtist,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: CMTimeGetSeconds(player.currentTime()),
            MPNowPlayingInfoPropertyPlaybackRate: Double(player.rate),
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue
        ]
        if let duration = item?.duration, duration.isNumeric {
            info[MPMediaItemPropertyPlaybackDuration] = CMTimeGetSeconds(duration)
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info

        guard let artworkURL = URL(string: currentArtwork), !currentArtwork.isEmpty else { return }
        URLSession.shared.dataTask(with: artworkURL) { data, _, _ in
            guard let data = data, let image = UIImage(data: data) else { return }
            DispatchQueue.main.async {
                let artwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
                var current = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
                current[MPMediaItemPropertyArtwork] = artwork
                MPNowPlayingInfoCenter.default().nowPlayingInfo = current
            }
        }.resume()
    }
}

/**
 * Capacitor 插件桥接：与 TS 侧 src/plugins/native_audio/definitions.ts 一一对应
 */
@objc(NativeAudioPlugin)
public class NativeAudioPlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "NativeAudioPlugin"
    public let jsName = "NativeAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "seek", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setVolume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise)
    ]

    private let engine = NativeAudioEngine.shared

    override public func load() {
        engine.onEvent = { [weak self] name, payload in
            self?.notifyListeners(name, data: payload)
        }
        engine.setupRemoteCommands()
    }

    @objc func play(_ call: CAPPluginCall) {
        guard let src = call.getString("src"), !src.isEmpty else {
            call.reject("src 不能为空")
            return
        }
        engine.play(
            url: src,
            title: call.getString("title") ?? "",
            artist: call.getString("artist") ?? "",
            artwork: call.getString("artwork") ?? "",
            positionMs: call.getInt("positionMs") ?? 0,
            autoPlay: call.getBool("autoPlay") ?? true
        ) { error in
            if let error = error {
                call.reject(error.localizedDescription)
            } else {
                call.resolve(self.engine.snapshot())
            }
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        engine.pause()
        call.resolve(engine.snapshot())
    }

    @objc func resume(_ call: CAPPluginCall) {
        engine.resume()
        call.resolve(engine.snapshot())
    }

    @objc func seek(_ call: CAPPluginCall) {
        engine.seek(positionMs: call.getInt("positionMs") ?? 0)
        call.resolve(engine.snapshot())
    }

    @objc func setRate(_ call: CAPPluginCall) {
        engine.setRate(Float(call.getDouble("rate") ?? 1.0))
        call.resolve(engine.snapshot())
    }

    @objc func setVolume(_ call: CAPPluginCall) {
        engine.setVolume(Float(call.getDouble("volume") ?? 1.0))
        call.resolve(engine.snapshot())
    }

    @objc func stop(_ call: CAPPluginCall) {
        engine.stop()
        call.resolve()
    }

    @objc func getState(_ call: CAPPluginCall) {
        call.resolve(engine.snapshot())
    }
}

/**
 * 用子类挂载本地插件，避免依赖 CocoaPods 的插件自动发现
 */
class BridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(NativeAudioPlugin())
    }
}