import type React from "react";
import { getDayOfMessages } from "../../../utils/MessagesDay";
import { toLocaleTime } from "../../../utils/MessagesTime";
import { useAppSelector } from "../../../redux/hooks";
import { getGroupSeenMembers } from "../../../utils/getGroupSeenMembers";
import { memo, useRef, useState } from "react";
import { useOutsideElement } from "../../../hooks/useOutsideElement";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisVertical } from "@fortawesome/free-solid-svg-icons";
import { toast } from "react-toastify";

type propsType = {
  messages: AllMessageType;
  groupMembers: Map<string, { username: string; profile: string }> | undefined;
  previousMessageTime: React.RefObject<string>;
  handleDeleteMessage: (message: AllMessageType) => void;
};
export default memo(function SentMessages(props: propsType) {
  const { messages, groupMembers, previousMessageTime, handleDeleteMessage } =
    props;
  const { currentUser } = useAppSelector((state) => state.auth);
  const { allMessages } = useAppSelector((state) => state.chat);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  let optionElementRef = useRef<any>(null);

  function closeOptions() {
    optionElementRef.current.nextElementSibling.classList.remove(
      "DisplayOptions",
    );
    setIsVisible(false);
  }

  useOutsideElement(optionElementRef, closeOptions);

  const isSeen = (messages: AllMessageType) => {
    const seenMessages = allMessages.filter((message) => message.seen === true);
    return seenMessages[seenMessages.length - 1]?._id === messages?._id;
  };

  const handleMouseOver = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    const hoverdMessage = e.currentTarget.children[0];
    hoverdMessage.classList.add("displayOptionBtn");
  };

  const handleMouseLeave = (
    e: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    const hoverdMessage = e.currentTarget.children[0];
    hoverdMessage.classList.remove("displayOptionBtn");
  };
  
  const handleOptions = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    setIsVisible(true);
    const options = e.currentTarget.nextElementSibling as HTMLDivElement;
    optionElementRef.current = e.target;
    if (options.classList.contains("DisplayOptions")) {
      options?.classList.remove("DisplayOptions");
      return;
    }
    options?.classList.add("DisplayOptions");
  };

  const handleCopyMessage = async (message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      toast("Copied to clipboard", {
        position: "bottom-center",
      });
    } catch (error) {
      console.log("Failed to copy message: ", error);
    }
  };
  return (
    <>
      <h2 className="Messages_Day">
        {getDayOfMessages(messages.createdAt, previousMessageTime)}
        <p className="visually-hidden">day</p>
      </h2>
      <div
        className="SentMessages_Wrapper"
        onMouseOver={(e) => handleMouseOver(e)}
        onMouseLeave={(e) => (!isVisible ? handleMouseLeave(e) : null)}
      >
        <div className="Options">
          <FontAwesomeIcon
            className="optionBtn"
            icon={faEllipsisVertical}
            onClick={(e) => handleOptions(e)}
          />
          <div className="option">
            <button
              className="option_buttton"
              aria-label="Delete"
              onClick={() => handleDeleteMessage(messages)}
            >
              Delete
            </button>
            <button
              className="option_buttton"
              aria-label="copy message"
              onClick={() =>
                handleCopyMessage(messages.messageContent || messages.text)
              }
            >
              Copy
            </button>
          </div>
        </div>

        <div className="SentMessages_All">
          <p className="sentTime time">{toLocaleTime(messages.createdAt)}</p>
          <div className="SentText_Wrapper">
            {messages.messageContent === 'text/image' &&  (
              <div className="messageimg_wrapper">
                <img
                  className="message_img"
                  height={150}
                  width={250}
                  src={messages.file.url}
                />
              </div>
            )}
            <div className="messageStyle ">
              {messages.messageContent || messages.text}
              {!Array.isArray(messages.reactions) && messages.reactions && (
                <p className="PrivateMessage_reaction">{messages.reactions}</p>
              )}

              {Array.isArray(messages.reactions) &&
                messages.reactions.length > 0 && (
                  <div className="Group_Reactions">
                    {messages.reactions.map((react) => (
                      <p className="reaction">{react.reaction}</p>
                    ))}
                  </div>
                )}
            </div>
            <div className="Message_details">
              {!Array.isArray(messages.seen) && isSeen(messages) && (
                <p id="Seen_Message">Seen</p>
              )}
              {Array.isArray(messages.seen) && (
                <div className="Seen_GroupMembers">
                  {groupMembers &&
                    currentUser &&
                    getGroupSeenMembers(
                      messages,
                      currentUser,
                      allMessages,
                      groupMembers,
                    )?.map((id: any) => (
                      <img
                        className="ReceivedMessage_Profile"
                        src={id}
                        width={18}
                        height={18}
                      ></img>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
});
