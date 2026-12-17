import { memo, useRef } from "react";

import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import {
  deleteMessage,
  updateUserConversation,
} from "../../../redux/Chat/ChatSlice";

import ReceivedMessages from "./ReceivedMessages";
import SentMessages from "./SentMessages";
import { useUser } from "../../../lib/context";
import { isGroup } from "../../../utils/IsGroup";
import type { EmojiClickData } from "emoji-picker-react";
import { useDeleteMessagesMutation } from "../../../redux/Chat/chatQuerySlice";
import { decryptMessage, deriveSharedKey } from "../../../utils/End2End";
import { asyncFunctionWrapper } from "../../../utils/TryCatch";
import { toast } from "react-toastify";

type propsType = {
  lastMessageRef: React.RefObject<HTMLDivElement | null>;
  groupMembers: Map<string, { username: string; profile: string }> | undefined;
  isLoading: boolean;
  isError: boolean;
  scrollPosRef: React.RefObject<number | null>;
};

export default memo(function Messages(props: propsType) {
  const { lastMessageRef, groupMembers, isLoading, scrollPosRef } = props;

  const { socket } = useUser();
  const { currentUser } = useAppSelector((state) => state.auth);
  const { selectedUser, allMessages, onlineUsers } = useAppSelector(
    (state) => state.chat,
  );

  if (!currentUser) {
    return;
  }

  const dispatch = useAppDispatch();

  const previousMessageTime = useRef<string>("");

  if (!selectedUser) {
    console.log("No selected User");
    return;
  }

  const receiverSocketId = onlineUsers[selectedUser._id];

  const [deleteMessageRequest] = useDeleteMessagesMutation();

  const handleDeleteMessage = asyncFunctionWrapper(
    async (message: AllMessageType) => {
      const groupOrPrivate = Object.hasOwn(message, "groupId")
        ? "group"
        : "messages";
      const response = await deleteMessageRequest({
        type: groupOrPrivate,
        messageId: message._id,
        receiverSocketId,
      }).unwrap();
      const decryptedConversation = await decryptConversationObject(
        response.conversation,
      );
      if (!decryptedConversation) return;
      dispatch(
        updateUserConversation({
          conversation: decryptedConversation,
          currentUser,
        }),
      );
      const messageSpaceDiv = document.getElementsByClassName('Messages')[0];
      if(messageSpaceDiv) scrollPosRef.current = messageSpaceDiv.scrollHeight - messageSpaceDiv.scrollTop ;
      dispatch(deleteMessage(message));
    },
    {
      message: "Error in deleting message",
    },
  );

  const reactToMessage = (messageId: string, emojiObject: EmojiClickData) => {
    if (socket) {
      if (selectedUser && isGroup(selectedUser)) {
        socket.emit("Reacted_To_GroupMessage", {
          messageId,
          reaction: emojiObject.emoji,
          roomId: selectedUser.roomId,
          userId: currentUser && currentUser._id,
        });
        return;
      }

      socket.emit("Reacted_To_Message", {
        messageId,
        reaction: emojiObject.emoji,
      });
    }
  };

  const handleDeleteReaction = (
    e: React.MouseEvent<HTMLParagraphElement, MouseEvent>,
    messageId: string,
  ) => {
    e.preventDefault();
    if (selectedUser && isGroup(selectedUser)) {
      socket?.emit("Delete_GroupMessage_Reaction", {
        messageId,
        userId: currentUser && currentUser._id,
        roomId: selectedUser.roomId,
      });
    }
    socket?.emit("Delete_Reaction", { messageId, reaction: "" });
  };

  const isReceiver = (message: any) => {
    return message.senderId !== currentUser?._id;
  };

  const decryptConversationObject = async (Conversation: Conversation) => {
    if (!Conversation) {
      console.log("Conversation is undefined");
      return;
    }
    if (!selectedUser) return;
    if (isGroup(selectedUser) || !selectedUser.publicKey) return;
    const publicKey = selectedUser.publicKey.publicKey;
    const sharedKey = await deriveSharedKey(publicKey);
    if (!sharedKey) return;
    const { lastMessage } = Conversation;
    const decryptedMessage = await decryptMessage(
      lastMessage.message,
      sharedKey,
      lastMessage.messageIv,
    );

    const updatedLastMessage = {
      ...lastMessage,
      message: decryptedMessage || "",
    };
    const updatedConversation = {
      ...Conversation,
      lastMessage: updatedLastMessage,
    };
    return updatedConversation;
  };

  const handleCopyMessage = asyncFunctionWrapper(
    async (message: string) => {
      await navigator.clipboard.writeText(message);
      toast("Copied to clipboard", {
        position: "bottom-center",
      });
    },
    {
      message: "Failed to copy message",
    },
  );

  return (
    <>
      {isLoading && <div className="MessagesLoader blackloader"></div>}
      {allMessages.map((messages: AllMessageType) => {
        if (currentUser && isReceiver(messages)) {
          return (
            <ReceivedMessages
              key={messages._id}
              messages={messages}
              previousMessageTime={previousMessageTime}
              lastMessageRef={lastMessageRef}
              groupMembers={groupMembers}
              reactToMessage={reactToMessage}
              handleDeleteReaction={handleDeleteReaction}
              handleCopyMessage={handleCopyMessage}
            />
          );
        } else {
          return (
            <SentMessages
              key={messages._id}
              messages={messages}
              groupMembers={groupMembers}
              previousMessageTime={previousMessageTime}
              handleDeleteMessage={handleDeleteMessage}
              handleCopyMessage={handleCopyMessage}
            />
          );
        }
      })}
    </>
  );
});
