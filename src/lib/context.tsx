import React, { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAppSelector } from "../redux/hooks";
import { getRefreshToken } from "./axios";

type UserContextType = {
  socket: any;
};

const userContextState = {
  socket: null,
};
const userContext = createContext<UserContextType>(userContextState);

export const useUser = () => useContext(userContext);

export const User = ({ children }: { children: React.ReactNode }) => {
  const { currentUser: user } = useAppSelector((state) => state.auth);

  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!user) return;

    let isRefreshing = false;

    const newSocket = io(import.meta.env.VITE_API, {
      query: { userId: user?._id, username: user?.username },
      withCredentials: true,
    });

    setSocket(newSocket);

    newSocket.on("connect", () => {
      isRefreshing = false;
      newSocket.emit("connected");
    });

    newSocket.on("connect_error", async (err) => {
      console.log("Socket-Error: ", err);
      if (isRefreshing) return;
      newSocket.disconnect();
      try {
        if (err.message === "Unauthorized") {
          isRefreshing = true;
          await getRefreshToken();
          newSocket.connect();
        }
      } catch (err) {
        console.log("Socket re-connection error: ", err);
        isRefreshing = false;
      }
    });

    return () => {
      console.log("Disconnection socket");
      newSocket.disconnect();
      setSocket(null);
    };
  }, [user?._id]);

  const value = {
    socket,
  };
  return <userContext.Provider value={value}>{children}</userContext.Provider>;
};
