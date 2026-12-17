import { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { prependMessages, setAllMessages } from "../redux/Chat/ChatSlice";
import { useGetMessagesMutation } from "../redux/Chat/chatQuerySlice";
import { decryptFile, decryptMessage, deriveSharedKey } from "../utils/End2End";
import { isGroup } from "../utils/IsGroup";
import axios from "axios";
import { asyncFunctionWrapper } from "../utils/TryCatch";

export default function useChatMessages(
  MessageSpaceRef: React.RefObject<HTMLDivElement | null>,
  scrollPosRef: React.RefObject<number | null>,
) {
  const { selectedUser } = useAppSelector((state) => state.chat);
  const dispatch = useAppDispatch();

  const skipMessages = useRef(0);
  // const currentPage = useRef<number>(1);
  // const hasNextPage = useRef<boolean>(true);
  const beforeMessageId = useRef<string | undefined>("");
  const loadingRef = useRef(false);
  const [getMessages, { isLoading, isError }] = useGetMessagesMutation();

  useEffect(() => {
    if (!selectedUser) return;
    const fetch = asyncFunctionWrapper(
      async () => {
        const res = await getMessages({
          selectedUserId: selectedUser._id,
          beforeMessageId: beforeMessageId.current,
          // page: currentPage.current,
        }).unwrap();
        [];
        // currentPage.current += 1;
        // hasNextPage.current = res.hasNextPage;
        beforeMessageId.current = res.nextCursor;
        const data = res.messages.toReversed();
        const messages = await decryptAllMessagesAndFiles(data);
        dispatch(setAllMessages(messages));
      },
      {
        message: "Failed to get recent Messages",
      },
    );

    fetch();

    return () => {
      dispatch(setAllMessages([]));
      skipMessages.current = 0;
      // currentPage.current = 1;
      scrollPosRef.current = 0;
      beforeMessageId.current = "";
    };
  }, [selectedUser]);

  //Fetch Recent Messages
  useEffect(() => {
    if (!selectedUser) return;
    const messageSpaceDiv = MessageSpaceRef.current;

    if (!messageSpaceDiv) return;
    messageSpaceDiv.scrollTop = messageSpaceDiv.scrollHeight;

    const MoreRecentMessages = asyncFunctionWrapper(
      async () => {
        // if (!hasNextPage.current) return;
        if (!beforeMessageId.current) return;
        loadingRef.current = true;
        const res = await getMessages({
          selectedUserId: selectedUser._id,
          beforeMessageId: beforeMessageId.current,
          // page: currentPage.current,
        }).unwrap();
        // currentPage.current += 1;
        // hasNextPage.current = res.hasNextPage;
        beforeMessageId.current = res.nextCursor;

        const data = res.messages.toReversed();
        const messages = await decryptAllMessagesAndFiles(data);

        dispatch(prependMessages(messages));
      },
      {
        message: "Failed to get recent Messages",
      },
      () => {
        loadingRef.current = false;
      },
    );

    const windw = () => {
      if (
        Math.floor(messageSpaceDiv.scrollTop) >= 1 &&
        Math.floor(messageSpaceDiv.scrollTop) <= 5 &&
        // allMessages.length > 15 &&
        !loadingRef.current
      ) {

        scrollPosRef.current = messageSpaceDiv.scrollHeight;
        skipMessages.current += 15;

        MoreRecentMessages();
      }
    };

    messageSpaceDiv.addEventListener("scroll", windw);

    return () => {
      messageSpaceDiv.removeEventListener("scroll", windw);
      dispatch(setAllMessages([]));
      skipMessages.current = 0;
      // currentPage.current = 1;
      beforeMessageId.current = " ";
      scrollPosRef.current = 0;
    };
  }, [selectedUser]);

  const decryptAllMessagesAndFiles = async (data: AllMessageType[]) => {
    if (selectedUser && !isGroup(selectedUser) && selectedUser?.publicKey) {
      let sharedSecret = await deriveSharedKey(
        selectedUser.publicKey.publicKey,
      );

      if (!sharedSecret) return;

      let decryptedMessages = data.map(
        async (encryptedMessage: AllMessageType) => {
          let decryptedMessage = await decryptMessage(
            encryptedMessage.messageContent,
            sharedSecret,
            encryptedMessage.iv,
          );
          if (!decryptedMessage || typeof decryptedMessage !== "string") {
            console.log("empty decrypted message");
            decryptedMessage = "";
          }
          const decryptedMessageObject = {
            ...encryptedMessage,
            messageContent: decryptedMessage,
          };

          const decryptedMessageAndFileObj = await decryptFileUrl(
            decryptedMessageObject,
            sharedSecret,
          );
          return decryptedMessageAndFileObj;
        },
      );
      let messages = await Promise.all(decryptedMessages);
      return messages;
    }
    return data;
  };

  const decryptFileUrl = async (
    message: AllMessageType,
    sharedKey: CryptoKey,
  ) => {
    if (!selectedUser) {
      console.log("Is a group");
      return;
    }
    if (isGroup(selectedUser) || !selectedUser.publicKey) {
      console.log("Public Key Empty");
      return;
    }

    if (message.messageType === "text") return message;

    const fileBlob: ArrayBuffer = (
      await axios.get(message.file.url, {
        responseType: "arraybuffer",
      })
    ).data;

    const url = await decryptFile(fileBlob, sharedKey);
    const newMessage = {
      ...message,
      file: {
        ...message.file,
        url: url,
      },
    };

    return newMessage;
  };

  return { isLoading, isError };
}
