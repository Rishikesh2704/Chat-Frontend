type User = {
  conversationId?:string,
  _id: string;
  email: string;
  username: string;
  GroupName?: string;
  password: null;
  profile: string;
  publicKey?: {
    _id: string;
    user: string;
    publicKey: string;
    createdAt: string;
    updatedAt: string;
  };
  createdAt: string;
  updatedAt: string;
};

type Group = {
  conversationId?:string,
  _id: string;
  groupName: string;
  admins: string[];
  members: string[];
  roomId: string;
  profile: string;
  lastMessage: {
    message: string;
    senderId: string;
    messageType: string;
  };
  createdAt: string;
  updatedAt: string;
};

type AllMessageType = {
  conversationId: string;
  _id: string;
  senderId: string;
  receiverId: string;
  text: string;
  messageContent: string;
  messageType: "text" | "image" | "video" | "document" | "text/image"
  iv: string;
  seen: boolean | string[];
  file: {
    name:string,
    url:string,
    type:string,
    size:number
  };
  createdAt: string;
  updatedAt: string;
  reactions: string;
};

type groupMembersType = {
  id: string;
  username: string;
  profile: string;
};

type Conversation = {
  _id: string;
  participants: { _id: string; username: string; profile: string, email:string, createdAt:string, updatedAt:string }[];
  isGroup: boolean;
  unreadMessagesCount: {
    [key in User["_id"]]: Number;
  };
  group?: {
    _id: string;
    groupName: string;
    profile: string;
    roomId: string;
    admins: string[];
    members: string[];
  };
  lastMessage: {
    message: string;
    senderId: string;
    messageType: string;
    messageIv: string;
  };
  updatedAt: string;
  createdAt: string;
};
