import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "../lib/context";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { setVideoCallModal } from "../redux/Modal/ModalSlice";
import { toast } from "react-toastify";
import { asyncFunctionWrapper } from "../utils/TryCatch";

const ICE_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export default function usePeerToPeer(roomId: any) {
  const { socket } = useUser();
  const { currentUser } = useAppSelector((state) => state.auth);
  const { videoCallModal } = useAppSelector((state) => state.modal);
  const [cameraMode, setCameraMode] = useState<"user" | "environment">("user");
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<any>(null);
  const remoteAudioRef = useRef<any>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<RTCPeerConnection | null>(null);
  const dispatch = useAppDispatch();

  const createPeerConnection = (peerId: any) => {
    const pc = new RTCPeerConnection(ICE_CONFIG);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track: any) => {
        pc.addTrack(track, localStreamRef.current as any);
      });
    }

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit("iceCandidate", { to: peerId, candidate });
    };

    pc.ontrack = (e) => {
      if (e.track.kind === "audio")
        remoteAudioRef.current.srcObject = e.streams[0];
      // if(e.track.kind === 'video') remoteVideoRef.current.srcObject = e.streams[0];
      remoteVideoRef.current.srcObject = e.streams[0];
    };
    peersRef.current = pc;
    return pc;
  };

  const cleanUp = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track: any) => track.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (peersRef.current) {
      peersRef.current.close();
      peersRef.current = null;
    }
  }, []);

  const switchCamera = useCallback(
    asyncFunctionWrapper(
      async () => {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoCameras = devices.filter((c) => c.kind == "videoinput");
        if (videoCameras.length < 3) {
          return;
        }

        console.log("Switch Camera");
        const newMode = cameraMode === "user" ? "environment" : "user";
        const newVideo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: newMode } },
          audio: false,
        });

        const newVideoTrack = newVideo.getVideoTracks()[0];
        const oldVideoTrack = localStreamRef.current?.getVideoTracks()[0];

        if (peersRef.current) {
          const videoSender = peersRef.current
            ?.getSenders()
            .find((sender) => sender.track?.kind === "video");
          if (videoSender) {
            await videoSender.replaceTrack(newVideoTrack);
          }
        }

        if (oldVideoTrack) {
          oldVideoTrack.stop();
          localStreamRef.current?.removeTrack(oldVideoTrack);
        }

        if (newVideoTrack) {
          localStreamRef.current?.addTrack(newVideoTrack);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
        setCameraMode(newMode);
      },
      {
        message: "Error while switching camera",
      },
    ),
    [cameraMode, videoCallModal.isVideo],
  );

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({
        video: videoCallModal.isVideo
          ? { facingMode: { ideal: cameraMode } }
          : false,
        audio: videoCallModal.isAudio,
      })
      .then((stream) => {
        cleanUp();

        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        socket.emit("join_callRoom", {
          roomId,
          username: currentUser?.username,
        });
      })
      .catch((err) => console.log("Access denied.", err));

    const handleUserJoined = async (data: any) => {
      const { socketId } = data;
      const pc = createPeerConnection(socketId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("offer", { to: socketId, sdp: offer });
    };

    const handleOffer = async (data: any) => {
      const { from, sdp } = data;
      const pc = createPeerConnection(from);
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("answer", { to: from, sdp: answer });
    };
    const handleAnswer = async (data: any) => {
      const { sdp } = data;
      const pc = peersRef.current;
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    };
    const handleIceCandidate = async (data: any) => {
      const { candidate } = data;
      const pc = peersRef.current;
      if (pc && candidate)
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
    };

    const handleEndCall = () => {
      cleanUp();
      dispatch(setVideoCallModal(false));
    };

    const handleCallRejected = () => {
      cleanUp();
      dispatch(setVideoCallModal(false));
      toast("Call Rejected");
    };

    socket.on("user_joined", handleUserJoined);

    socket.on("offer", handleOffer);

    socket.on("answer", handleAnswer);

    socket.on("iceCandidate", handleIceCandidate);

    socket.on("end_Call", handleEndCall);

    socket.on("CallRequest_Rejected", handleCallRejected);

    return () => {
      cleanUp();
      socket.off("user_joined", handleUserJoined);
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("iceCandidate", handleIceCandidate);
      socket.off("end_Call", handleEndCall);
      socket.off("CallRequest_Rejected", handleCallRejected);
    };
  }, [currentUser, cleanUp]);

  return {
    switchCamera,
    remoteVideoRef,
    remoteAudioRef,
    localVideoRef,
    cleanUp,
  };
}
