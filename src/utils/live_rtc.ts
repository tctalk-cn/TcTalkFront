/**
 * 浏览器端 WHIP 推流 / WHEP 拉流。
 * 协议很简单：POST 一个 SDP offer，服务端回 201 + SDP answer + Location 资源地址。
 */

const RTC_CONFIG: RTCConfiguration = {
    // 本机/局域网联调用 host 候选即可；跨公网部署要换成自己的 STUN/TURN
    iceServers: [],
};

/** 等 ICE 收集完成，最多等 timeout 毫秒，避免无 ICE 服务的环境卡住 */
function waitIceGathering(pc: RTCPeerConnection, timeout = 2000): Promise<void> {
    if (pc.iceGatheringState === "complete") {
        return Promise.resolve();
    }
    return new Promise((resolve) => {
        const timer = window.setTimeout(done, timeout);

        function done() {
            window.clearTimeout(timer);
            pc.removeEventListener("icegatheringstatechange", check);
            resolve();
        }

        function check() {
            if (pc.iceGatheringState === "complete") {
                done();
            }
        }

        pc.addEventListener("icegatheringstatechange", check);
    });
}

async function exchangeSdp(url: string, offer: RTCSessionDescriptionInit) {
    const res = await fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/sdp"},
        body: offer.sdp ?? "",
    });
    const text = await res.text();
    if (res.status !== 201 && !res.ok) {
        throw new Error(text || `媒体服务返回 ${res.status}`);
    }
    return {
        answer: {type: "answer", sdp: text} as RTCSessionDescriptionInit,
        location: res.headers.get("Location") || "",
    };
}

export interface PublishHandle {
    pc: RTCPeerConnection;
    /** 结束推流（DELETE 会话 + 关闭连接） */
    stop: () => Promise<void>;
}

/**
 * 用本地摄像头/麦克风推流。
 *
 * @param publishUrl talk-live 签发的 WHIP 地址
 * @param stream getUserMedia 拿到的流
 */
export async function publishWhip(publishUrl: string, stream: MediaStream): Promise<PublishHandle> {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceGathering(pc);

    const {answer, location} = await exchangeSdp(publishUrl, offer);
    await pc.setRemoteDescription(answer);

    return {
        pc,
        stop: async () => {
            try {
                if (location) {
                    await fetch(location, {method: "DELETE"});
                }
            } catch (e) {
                console.warn("结束推流会话失败", e);
            }
            pc.close();
        },
    };
}

export interface PlayHandle {
    pc: RTCPeerConnection;
    close: () => void;
}

/**
 * WHEP 拉流。
 *
 * @param playUrl talk-live 签发的只读播放地址
 */
export async function playWhep(playUrl: string, onStream: (stream: MediaStream) => void): Promise<PlayHandle> {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const remote = new MediaStream();

    pc.addTransceiver("video", {direction: "recvonly"});
    pc.addTransceiver("audio", {direction: "recvonly"});

    pc.ontrack = (event) => {
        // 服务端的 answer 里音频 m 行也会被接受（但没实际音频），
        // 必须把每条 track 累积到同一个 MediaStream，不能直接用 event.streams[0] 覆盖，否则后到的音频会把画面顶掉
        if (!remote.getTracks().some((t) => t.id === event.track.id)) {
            remote.addTrack(event.track);
        }
        onStream(remote);
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceGathering(pc);

    const {answer} = await exchangeSdp(playUrl, offer);
    await pc.setRemoteDescription(answer);

    return {
        pc,
        close: () => pc.close(),
    };
}