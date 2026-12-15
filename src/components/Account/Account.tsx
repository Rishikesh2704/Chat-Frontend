import "./Account.css";
import profile from "../../assets/profile.jpg";
import { useState } from "react";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { isGroup } from "../../utils/IsGroup";
import useGroupMembers from "../../hooks/useGroupMembers";
import { setShowDetails } from "../../redux/Chat/ChatSlice";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRightFromBracket,
  faCamera,
  faKey,
  faMessage,
  faPhone,
  faVideo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { removeCurrentUser, setCurrentUser } from "../../redux/Auth/AuthSlice";
import { useSetProfileMutation } from "../../redux/Chat/chatQuerySlice";
import { toast } from "react-toastify";
import { useLogoutMutation } from "../../redux/Auth/authQuerySlice";
import { useNavigate } from "react-router";
import { useUser } from "../../lib/context";
import { asyncFunctionWrapper } from "../../utils/TryCatch";
import { useMobileBackButton } from "../../hooks/usemobileBackButton";

function toLocaleTime(time: string) {
  const date = new Date(time);
  const formattedDate = date.toLocaleDateString();
  return formattedDate;
}

export default function Account() {
  const { socket } = useUser();
  const [preview, setPreview] = useState<string>("");
  const [file, setFile] = useState<File>();
  const { currentUser } = useAppSelector((state) => state.auth);
  const { selectedUser, showDetails } = useAppSelector((state) => state.chat);
  const current_user = showDetails.currentUser ? currentUser : selectedUser;
  const groupMembers = useGroupMembers();

  const dispatch = useAppDispatch();
  const [setProfile] = useSetProfileMutation();
  const [logout] = useLogoutMutation();

  useMobileBackButton(true, () => {
    dispatch(setShowDetails({ currentUser: true, state: false }));
  });

  const navigate = useNavigate();

  const handleUpdateProfile = asyncFunctionWrapper(
    async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      e.preventDefault();
      const form = new FormData();

      if (file) form.append("profile", file);

      current_user && form.append("oldProfile", current_user.profile);

      const response = await toast.promise(setProfile(form).unwrap(), {
        pending: "Updating Profile",
        success: "Updated Profile",
        error: "Failed to Update Profile",
      });

      console.log("Response: ", response);
      dispatch(setCurrentUser(response.user));
      const stringUser = JSON.stringify(response.user);
      localStorage.setItem("Current_User", stringUser);
      setPreview("");
    },
    { message: "Error while updating profile" },
  );

  const handleUploadFile = (
    e: React.ChangeEvent<HTMLInputElement, HTMLInputElement>,
  ) => {
    if (e.target.files) {
      const blob = URL.createObjectURL(e.target.files[0]);
      setFile(e.target.files[0]);
      setPreview(blob);
    }
  };

  const handleLogOut = asyncFunctionWrapper(
    async () => {
      await logout().unwrap();
      dispatch(setShowDetails({ currentUser: true, state: false }));
      dispatch(removeCurrentUser());
      socket && socket.disconnect();
      navigate("/authentication/login");
    },
    { message: "Failed to logout" },
  );

  return (
    <main className="Account">
      <div
        className="Close_Details"
        aria-label="close details"
        onClick={() =>
          dispatch(setShowDetails({ currentUser: true, state: false }))
        }
      >
        <FontAwesomeIcon icon={faXmark} className="Close_Icon" />
      </div>

      <div className="Account_Profile">
        <figure className="Account_Image">
          <h1 id="Profile_Heading">Profile</h1>
          <div className="Profile_Wrapper">
            <img
              className="Profile"
              src={preview || current_user?.profile || profile}
              alt=""
            ></img>

            <label
              htmlFor="profileUpload"
              className="Upload_Button"
              aria-label="Upload Profile"
            >
              <FontAwesomeIcon icon={faCamera} />
              <input
                id="profileUpload"
                type="file"
                onChange={(e) => handleUploadFile(e)}
              />
            </label>
          </div>
          <figcaption id="Profile_Username">
            {current_user &&
              (!isGroup(current_user)
                ? current_user.username
                : current_user?.groupName)}
          </figcaption>
        </figure>

        {preview && (
          <button
            onClick={(e) => handleUpdateProfile(e)}
            id="UpdateProfile_Btn"
          >
            <p>Update Profile</p>
          </button>
        )}
      </div>

      {current_user !== currentUser && (
        <div className="ChatOptions">
          <button className="ChatOptions_Btns">
            <FontAwesomeIcon icon={faPhone} />
            <p className="Btns_tag">call</p>
          </button>
          <button className="ChatOptions_Btns">
            <FontAwesomeIcon icon={faVideo} />
            <p className="Btns_tag">video call</p>
          </button>
          <button className="ChatOptions_Btns">
            <FontAwesomeIcon icon={faMessage} />
            <p className="Btns_tag">message</p>
          </button>
        </div>
      )}

      <div className="Account_Info">
        {currentUser && !isGroup(currentUser) && (
          <div className="rows">
            <h2>Email</h2>
            <span>
              {current_user && !isGroup(current_user) && current_user.email}
            </span>
          </div>
        )}
        <div className="rows">
          <h2>Created At</h2>
          <span> {current_user && toLocaleTime(current_user.createdAt)}</span>
        </div>
        <div className="rows">
          <h2>Updated At</h2>
          <span>{current_user && toLocaleTime(current_user.updatedAt)}</span>
        </div>
      </div>

      {groupMembers && (
        <div className="GroupMembers_Info">
          <h1 id="Heading">Members</h1>

          {Array.from(groupMembers.entries()).map(
            ([id, user]: [id: any, user: any]) => {
              if (Object.hasOwn(user, "roomId")) return;
              return (
                <div key={id} className="User_Wrapper">
                  <figure>
                    <div className="profile_picture">
                      <img src={user.profile} />
                    </div>
                    <div
                    // className={`${Object.keys(onlineUsers).includes(user._id) ? "online" : ""}`}
                    ></div>
                  </figure>
                  <div className="User_Details">
                    <h2>{user.username}</h2>
                  </div>
                </div>
              );
            },
          )}
        </div>
      )}

      {current_user === currentUser && (
        <div className="Settings">
          <h1 className="Setting_Heading">Settings</h1>
          <div className="Setting_Options">
            <button className="Setting_Options-btns">
              <FontAwesomeIcon icon={faKey} />
              <p className="OptionBtn_tag">Change Password</p>
            </button>
            <button className="Setting_Options-btns" onClick={handleLogOut}>
              <FontAwesomeIcon icon={faArrowRightFromBracket} />
              <p className="OptionBtn_tag">Logout</p>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
