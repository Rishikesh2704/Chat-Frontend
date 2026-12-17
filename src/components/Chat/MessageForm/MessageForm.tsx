import React, { useRef, useState } from "react";
import EmojiPicker, { EmojiStyle } from "emoji-picker-react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFaceGrin, faPaperPlane } from "@fortawesome/free-regular-svg-icons";
import { faPaperclip, faX } from "@fortawesome/free-solid-svg-icons";

import "./MessageForm.css";

import { useUser } from "../../../lib/context";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import {
  addNewMessage,
  updateUserConversation,
} from "../../../redux/Chat/ChatSlice";
import { isGroup } from "../../../utils/IsGroup";
import { useOutsideElement } from "../../../hooks/useOutsideElement";
import {
  useSendGroupMessageMutation,
  useSendMessageMutation,
} from "../../../redux/Chat/chatQuerySlice";
import {
  decryptMessage,
  deriveSharedKey,
  encryptFile,
  encryptMessage,
} from "../../../utils/End2End";
import { asyncFunctionWrapper } from "../../../utils/TryCatch";

type propsType = {
  message: string | undefined;
  setMessage: (message: any) => void;
  scrollPosRef: React.RefObject<number | null>
};

type FileType = {
  name: string;
  originalFile: string;
  blob: Blob;
  type: string;
  size: string;
};

function getSelectedUserSocketId(onlineUsers: any[] | null, selectedUser: any) {
  if (isGroup(selectedUser)) return selectedUser.roomId;
  if (onlineUsers) {
    const selectedUserSocketId = Object.entries(onlineUsers).find(
      ([key, _]) => key == selectedUser._id,
    );
    return selectedUserSocketId && selectedUserSocketId[1];
  } else {
    return null;
  }
}

export default function MessageForm(props: propsType) {
  const { message, setMessage, scrollPosRef } = props;
  const { selectedUser, onlineUsers, allMessages } = useAppSelector(
    (state) => state.chat,
  );
  const { currentUser } = useAppSelector((state) => state.auth);
  const { socket } = useUser();

  const dispatch = useAppDispatch();

  const [file, setFile] = useState<FileType | null>(null);
  const [preview, setPreview] = useState("");
  const [emojiVisible, setEmojiVisible] = useState(false);

  const emojiBtnRef = useRef<any>(null);
  const lastMessage = allMessages.at(-1);

  const [sendMessageRequest, { isLoading: SendingMessage }] =
    useSendMessageMutation();
  const [sendGroupMessage] = useSendGroupMessageMutation();

  function closeEmojiBtn() {
    setEmojiVisible(false);
  }

  useOutsideElement(emojiBtnRef, closeEmojiBtn);

  let selectedUserSocketId: any = getSelectedUserSocketId(
    onlineUsers,
    selectedUser,
  );

  if (!selectedUser) {
    console.log("No SelectedUser");
    return;
  }

  async function messageFriendRequest(
    onlineUsers: any[] | null,
    selectedUser: User,
    file: FileType | null,
    message: any,
    iv: any,
    conversationId: string | "",
  ) {
    if (!onlineUsers || !selectedUser) {
      console.log("One of the args is missing");
      return;
    }
    if (!file && !message) {
      console.log("NO Message and File Provided");
    }
    const userSocketId = onlineUsers
      ? onlineUsers[selectedUser._id as any]
      : "";
    const form = new FormData();

    form.append("fileBlob", file?.blob || "");
    form.append("fileType", file?.type || "");
    form.append("fileName", file?.name || "");
    form.append("fileSize", file?.size || "");
    form.append("message", message);
    form.append("iv", iv);
    form.append("conversationId", conversationId);
    form.append("receiverSocketId", userSocketId);
    return await sendMessageRequest({
      selectedUserId: selectedUser?._id,
      data: form,
    }).unwrap();
  }

  async function groupMessageRequest(
    group: Group,
    message: string | undefined,
    file: FileType | null,
    conversationId: string | "",
  ) {
    if (!file && !message) {
      console.log("NO Message and File Provided");
    }
    const form = new FormData();
    form.append("message", message || "");
    // form.append("image", file || "");
    form.append("conversationId", conversationId);
    form.append("room", group.roomId);
    return await sendGroupMessage({ groupId: group?._id, data: form }).unwrap();
  }

  const handleImageUploadChange = async (
    e: React.ChangeEvent<HTMLInputElement, HTMLInputElement>,
  ) => {
    if (e.target.files) {
      if (!isGroup(selectedUser) && selectedUser.publicKey) {
        const preview = URL.createObjectURL(e.target.files[0]);
        setPreview(preview);
        const encryptedFile = await encryptFile(
          e.target.files[0],
          selectedUser.publicKey.publicKey,
        );
        let File = e.target.files[0];
        if (!encryptedFile) {
          return;
        }
        const fileObj = {
          name: File.name,
          originalFile: preview,
          blob: encryptedFile,
          type: File.type,
          size: File.size.toString(),
        };
        setFile(fileObj);
      }
    }
  };

  const sendMessage = asyncFunctionWrapper(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (message == undefined) return;

      let encryptedData;
      const messageSpaceDiv = document.getElementsByClassName("Messages")[0];

      if (!isGroup(selectedUser) && selectedUser.publicKey) {
        encryptedData = await encryptMessage(
          message,
          selectedUser.publicKey?.publicKey,
        );
      }

      const messageRequest = !isGroup(selectedUser)
        ? await messageFriendRequest(
            onlineUsers,
            selectedUser as User,
            file,
            encryptedData?.encryptedMessage,
            encryptedData?.iv,
            lastMessage?.conversationId || "",
          )
        : await groupMessageRequest(
            selectedUser as Group,
            message,
            file,
            lastMessage?.conversationId || "",
          );

      const decryptedConversationMessage = await decryptConversationObject(
        messageRequest.conversation,
      );

      !isGroup(selectedUser) &&
        decryptedConversationMessage &&
        currentUser &&
        dispatch(
          updateUserConversation({
            conversation: decryptedConversationMessage,
            currentUser,
          }),
        );

      const newMessageObject = {
        ...messageRequest.newMessage,
        messageContent: message,
        file: {
          ...messageRequest.file,
          url: file?.originalFile,
        },
      };

      dispatch(addNewMessage(newMessageObject));

      setMessage("");
      scrollPosRef.current = 0;
      messageSpaceDiv.scrollTo({
        top: messageSpaceDiv.scrollHeight,
        behavior: "smooth",
      });

      setFile(null);
      setPreview("");
    },
    {
      message: "Failed to send message",
    },
  );

  const decryptConversationObject = async (Conversation: Conversation) => {
    if (!Conversation) {
      console.log("Conversation is undefined");
      return null;
    }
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
    if (!decryptedMessage) return;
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

  const handleTextOnChange = (
    e: React.ChangeEvent<HTMLInputElement, HTMLInputElement>,
  ) => {
    setMessage(e.target.value);
  };

  const handleOnFocus = () => {
    if (socket) {
      let roomId = isGroup(selectedUser)
        ? selectedUser.roomId
        : selectedUserSocketId;
      socket.emit("Typing", {
        roomId: roomId,
        typerId: currentUser && currentUser._id,
        isTyping: true,
      });
    }
  };

  const handleOffFocus = () => {
    if (socket) {
      let roomId = isGroup(selectedUser)
        ? selectedUser.roomId
        : selectedUserSocketId;
      socket.emit("Typing", {
        roomId: roomId,
        typerId: currentUser && currentUser._id,
        isTyping: false,
      });
    }
  };

  const handleEmojiBtn = (
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => {
    emojiBtnRef.current = e.target;
    setEmojiVisible((prev) => !prev);
  };

  return (
    <div className="SendMessageFrom_Wrapper">
      <form className="message_form" onSubmit={(e) => sendMessage(e)}>
        <div className="Message_Input">
          <label id="message_label" htmlFor="message_input">
            message
          </label>

          <input
            type="text"
            id="message_input"
            onChange={(e) => handleTextOnChange(e)}
            onFocus={handleOnFocus}
            onBlur={handleOffFocus}
            placeholder="Message..."
            value={message as string}
          ></input>
          <label id="FileInputFor" htmlFor="select_file">
            <FontAwesomeIcon id="FileIcon" icon={faPaperclip} />
            <input
              type="file"
              name="image"
              id="select_file"
              onChange={(e) => handleImageUploadChange(e)}
            />
            <p className="visually-hidden">emoji</p>
          </label>

          <button
            aria-label="Emojis"
            type="button"
            id="Emojis"
            onClick={(e) => handleEmojiBtn(e)}
          >
            <FontAwesomeIcon icon={faFaceGrin} />
          </button>
        </div>

        <button type="submit" id="sendMessage_button" aria-label="send message">
          {!SendingMessage ? (
            <FontAwesomeIcon icon={faPaperPlane} />
          ) : (
            <div className="SendMessageLoader blackloader"></div>
          )}
        </button>

        {preview && (
          <div className="Preview_Wrapper slideInAnimation">
            <div className="Preview">
              <img
                className="Preview_Img"
                width={175}
                height="auto"
                src={preview}
                alt=""
              />
              <button
                className="Cancel_Button"
                type="button"
                onClick={(e) => {
                  e.currentTarget.parentElement?.parentElement?.classList.add(
                    "slideOutAnimation",
                  );
                  e.currentTarget.parentElement?.parentElement?.classList.remove(
                    "slideInAnimation",
                  );
                  setTimeout(() => setPreview(""), 250);
                  setFile(null);
                }}
              >
                <FontAwesomeIcon icon={faX} />
              </button>
            </div>
          </div>
        )}

        {emojiVisible && (
          <div className="Emoji_Wrapper">
            <EmojiPicker
              open={emojiVisible}
              className="Emojis_Main"
              emojiStyle={"native" as EmojiStyle}
              height={"100%"}
              onEmojiClick={(emojiObject) => {
                setMessage((prev: any) =>
                  prev !== undefined
                    ? prev + emojiObject.emoji
                    : emojiObject.emoji,
                );
                console.log(emojiObject);
              }}
            />
          </div>
        )}
      </form>
    </div>
  );
}
