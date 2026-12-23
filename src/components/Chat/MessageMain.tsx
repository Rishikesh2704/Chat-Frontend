import { lazy, useCallback, useLayoutEffect, useRef, useState } from "react";

import "./MessageMain.css";

import useGroupMembers from "../../hooks/useGroupMembers";
import useChatMessages from "../../hooks/useChatMessages";
import useMessagesSeen from "../../hooks/useMessagesSeen";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import MessageHeader from "./ChatHeader/MessageHeader";
import MessageForm from "./MessageForm/MessageForm";
import { useMobileBackButton } from "../../hooks/usemobileBackButton";
import { setSelectedUser } from "../../redux/Chat/ChatSlice";

const Messages = lazy(() => import("./MessageSpace/Messages"));

type MessageSpaceProps = {
  isTyping: any;
};

export default function MessageSpace(props: MessageSpaceProps) {
  const { isTyping } = props;
  const { selectedUser, allMessages } = useAppSelector((state) => state.chat);

  const [message, setMessage] = useState<string | undefined>(undefined);

  const MessageSpaceRef = useRef<HTMLDivElement | null>(null);
  const scrollPosRef = useRef<number>(0);
  const lastMessageRef = useRef(null);
  const dispatch = useAppDispatch();

  const { isLoading, isError } = useChatMessages(MessageSpaceRef, scrollPosRef);

  useMessagesSeen(lastMessageRef);
  useMobileBackButton(
    true,
    useCallback(() => {
      const mobileChatSpace = document.querySelector(".Chat_Space");
      const selectedUser = document.querySelector(".selectedUser");
      selectedUser?.classList.remove("selectedUser");
      mobileChatSpace?.classList.remove("mobileChat");
      dispatch(setSelectedUser(null))
    }, []),
  );

  const groupMembers = useGroupMembers();

  useLayoutEffect(() => {
    if (!selectedUser) return;

    const messageSpaceDiv = MessageSpaceRef.current;

    if (messageSpaceDiv) {
      messageSpaceDiv.scrollTo({
        top: messageSpaceDiv.scrollHeight - scrollPosRef.current,
      });
    }
  }, [allMessages, selectedUser]);

  if (isError) {
    throw isError;
  }
  return (
    <>
      <MessageHeader />

      <div className="chat_messages">
        <div className="Messages" ref={MessageSpaceRef}>
          <Messages
            lastMessageRef={lastMessageRef}
            groupMembers={groupMembers}
            isLoading={isLoading}
            isError={isError}
            scrollPosRef={scrollPosRef}
          />

          {isTyping.isTyping && (
            <div className="Typing_Wrapper">
              {groupMembers && (
                <img
                  src={groupMembers?.get(isTyping.id)?.profile}
                  width={25}
                  height={25}
                />
              )}
              <div className="messageStyle received">
                <div className="typing ">
                  <div className="dot"></div>
                  <div className="dot"></div>
                  <div className="dot"></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <MessageForm
        message={message}
        scrollPosRef={scrollPosRef}
        setMessage={setMessage}
      />
    </>
  );
}
