import React, { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAppSelector } from "../redux/hooks";
import { getRefreshToken } from "./axios";
import { asyncFunctionWrapper } from "../utils/TryCatch";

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

    newSocket.on(
      "connect_error",
      asyncFunctionWrapper(
        async (err: any) => {
          if (isRefreshing) return;
          newSocket.disconnect();
          if (err.message === "Unauthorized") {
            isRefreshing = true;
            await getRefreshToken();
            newSocket.connect();
          }
        },
        {
          message: "Socket re-connection error: ",
          onError: () => {
            isRefreshing = false;
          },
        },
      ),
    );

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
