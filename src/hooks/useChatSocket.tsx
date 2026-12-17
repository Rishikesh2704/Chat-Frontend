import { useEffect } from "react";
import {
  addNewMessage,
  deleteMessage,
  setOnlineUsers,
  updateReaction,
  updateSeenMessage,
  updateUserConversation,
} from "../redux/Chat/ChatSlice";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { useUser } from "../lib/context";
import { isGroup } from "../utils/IsGroup";
import { decryptFile, decryptMessage, deriveSharedKey } from "../utils/End2End";
import axiosInstance from "../lib/axios";
import axios from "axios";
import { toast } from "react-toastify";
import { setCallId, setVideoCallModal } from "../redux/Modal/ModalSlice";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPhone, faPhoneSlash } from "@fortawesome/free-solid-svg-icons";
export default function useChatSocket(setIsTyping: any) {
  const { currentUser } = useAppSelector((state) => state.auth);
  const { users, selectedUser } = useAppSelector((state) => state.chat);

  const { socket } = useUser();

  const dispatch = useAppDispatch();

  const VideoCallAcceptBtn = ({
    from,
    roomId,
    user,
    callId,
    callType,
    closeToast,
  }: {
    from: any;
    roomId: any;
    user: any;
    callId: any;
    callType: "video" | "audio";
    closeToast: () => void;
  }) => (
    <div className="call_btns">
      <button
        className="btn answerCall"
        onClick={() => {
          socket.emit("join_callRoom", {
            roomId,
            username: user.username,
            callId,
          });
          closeToast();
          if (callType === "video") {
            dispatch(setVideoCallModal(true));
          } else {
            const call: any = {
              view: true,
              isAudio: true,
              isVideo: false,
            };
            dispatch(setVideoCallModal(call));
          }
        }}
      >
        <FontAwesomeIcon icon={faPhone} />
      </button>
      <button
        className="btn cancelCall"
        onClick={() => {
          const user = {
            _id: currentUser?._id,
            username: currentUser?.username,
            profile: currentUser?.profile,
          };
          socket.emit("CallRequest_Rejected", { to: from, user, callId });
          closeToast();
        }}
      >
        <FontAwesomeIcon icon={faPhoneSlash} />
      </button>
    </div>
  );

  useEffect(() => {
    if (!socket || !currentUser) {
      console.log("Socket or current user not found");
      return;
    }

    socket.emit("connected");

    const handleIsTyping = (user: any) => {
      if (user.typerId === currentUser._id) return;
      setIsTyping({ id: user.typerId, isTyping: user.isTyping });
    };

    const handleSeenMessage = (message: AllMessageType) =>
      dispatch(updateSeenMessage(message));

    const handleGroupSeenMessages = (message: AllMessageType) =>
      dispatch(updateSeenMessage(message));

    const handleReaction = (message: AllMessageType) =>
      dispatch(updateReaction(message));

    const handleGroupMessageReaction = (message: AllMessageType) =>
      dispatch(updateReaction(message));

    const handleDeleteReaction = (message: any) =>
      dispatch(updateReaction(message));

    const handleDeleteGroupReaction = (message: AllMessageType) =>
      dispatch(updateReaction(message));

    const groupMessageHandler = (message: AllMessageType, ack: any) => {
      ack(true);
      if (message.senderId !== currentUser?._id) {
        dispatch(addNewMessage(message));
      }
    };

    const onlineUsersHandler = (UsersList: any) => {
      dispatch(setOnlineUsers(UsersList));
    };

    const privateMessageHandler = async (
      message: {
        conversation: Conversation;
        savedMessage: AllMessageType;
        key: string;
        iv: any;
      },
      ack: any,
    ) => {
      ack(true);
      let decryptedFileUrl;
      const senderId = message.savedMessage.senderId;
      const getPublicKey = await axiosInstance.get(
        `/users/publicKey/${senderId}`,
      );
      const publicKey = getPublicKey.data.publicKey;
      const sharedSecret = await deriveSharedKey(publicKey.publicKey);
      if (!sharedSecret) return;

      const decryptedMessage = await decryptMessage(
        message.savedMessage.messageContent,
        sharedSecret,
        message.iv,
      );
      if (message.savedMessage.messageType != "text") {
        const fetchedFile = (
          await axios(message.savedMessage.file.url, {
            responseType: "arraybuffer",
          })
        ).data;
        decryptedFileUrl = await decryptFile(fetchedFile, sharedSecret);
      }

      if (!decryptedMessage) return;
      const decryptedMessagObject = {
        ...message.savedMessage,
        messageContent: decryptedMessage,
        file: {
          ...message.savedMessage.file,
          url: decryptedFileUrl,
        },
      };

      const lastMessage = {
        ...message.conversation.lastMessage,
        message: decryptedMessage,
      };
      const decryptedMessageConversation = {
        ...message.conversation,
        lastMessage,
      };

      if (message.savedMessage.senderId !== selectedUser?._id) {
        dispatch(
          updateUserConversation({
            conversation: decryptedMessageConversation,
            currentUser,
          }),
        );
        return;
      }
      dispatch(addNewMessage(decryptedMessagObject));
      dispatch(
        updateUserConversation({
          conversation: decryptedMessageConversation,
          currentUser,
        }),
      );
    };

    const deletedMessageHandler = async (
      message: { deletedMessage: AllMessageType; conversation: Conversation },
      ack: any,
    ) => {
      ack(true);
      const { deletedMessage, conversation } = message;
      dispatch(deleteMessage(deletedMessage));
      if (!selectedUser || isGroup(selectedUser) || !selectedUser.publicKey)
        return;

      const sharedSecret = await deriveSharedKey(
        selectedUser.publicKey.publicKey,
      );

      if (!sharedSecret) return;

      const decryptedMessage = await decryptMessage(
        conversation.lastMessage.message,
        sharedSecret,
        conversation.lastMessage.messageIv,
      );

      if (!decryptedMessage) return;

      const updatedConversation = {
        ...conversation,
        lastMessage: {
          ...conversation.lastMessage,
          message: decryptedMessage,
        },
      };

      dispatch(
        updateUserConversation({
          conversation: updatedConversation,
          currentUser,
        }),
      );
    };

    const afterDisconnectedUsers = (onlineUsers: any) => {
      dispatch(setOnlineUsers(onlineUsers));
    };

    socket.on("Online_Users", onlineUsersHandler);
    socket.on("groupMessage", groupMessageHandler);
    socket.on("privateMessage", privateMessageHandler);
    socket.on("deletedMessage", deletedMessageHandler);
    socket.on("AfterDisconnection_Online_Users", afterDisconnectedUsers);

    socket.on("Typing", handleIsTyping);
    socket.on("Seen_Message", handleSeenMessage);
    socket.on("SeenBy_GroupMembers", handleGroupSeenMessages);
    socket.on("Reaction_Update", handleReaction);
    socket.on("Reaction_For_GroupMessage", handleGroupMessageReaction);
    socket.on("Deleted_Reaction", handleDeleteReaction);
    socket.on("Deleted_GroupMessage_Reaction", handleDeleteGroupReaction);

    return () => {
      socket.off("groupMessage", groupMessageHandler);
      socket.off("Online_Users", onlineUsersHandler);
      socket.off("privateMessage", privateMessageHandler);
      socket.off("AfterDisconnection_Online_Users", afterDisconnectedUsers);

      socket.off("Typing", handleIsTyping);
      socket.off("Seen_Message", handleSeenMessage);
      socket.off("SeenBy_GroupMembers", handleGroupSeenMessages);
      socket.off("Reaction_Update", handleReaction);
      socket.off("Reaction_For_GroupMessage", handleGroupMessageReaction);
      socket.off("Deleted_Reaction", handleDeleteReaction);
      socket.off("Deleted_GroupMessage_Reaction", handleDeleteGroupReaction);
      console.log("Diconnecting socket");
    };
  }, [socket, currentUser?._id, selectedUser?._id]);

  useEffect(() => {
    if (!socket) {
      console.log("Empty Socket");
      return;
    }
    const handleVideoCallRequest = (data: any) => {
      const { from, roomId, user, callId, callType } = data;
      dispatch(setCallId(callId));
      console.log("CallId ", callId);
      toast(`Call from ${user.username}`, {
        position: "top-center",
        autoClose: false,
        closeButton: (
          <VideoCallAcceptBtn
            from={from}
            roomId={roomId}
            user={user}
            callId={callId}
            callType={callType}
            closeToast={() => close()}
          ></VideoCallAcceptBtn>
        ),
      });
    };

    socket.on("Call_Request", handleVideoCallRequest);

    return () => {
      socket.off("Call_Request", handleVideoCallRequest);
    };
  }, [socket, currentUser]);

  useEffect(() => {
    if (!users) {
      console.log("No Users Found: ");
      return;
    }
    const groupRoomIds = users
      .filter((user) => isGroup(user))
      .map((group) => group.roomId);
    if (groupRoomIds.length > 0) {
      groupRoomIds.forEach((room) => {
        socket.emit("join_group", room);
      });
    }
  }, [users]);
}
