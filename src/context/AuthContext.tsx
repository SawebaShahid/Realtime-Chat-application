import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { io, Socket } from "socket.io-client";
import { User } from "../types.js";
import { authService } from "../services/api.js";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  socket: Socket | null;
  login: (payload: any) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
  updateUser: (updatedUser: User) => void;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getOAuthCallbackFromUrl(): { token: string; user: User } | null {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const userParam = params.get("user");

  if (!token || !userParam) return null;

  try {
    return { token, user: JSON.parse(userParam) as User };
  } catch {
    return null;
  }
}

function clearOAuthParamsFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("token") && !url.searchParams.has("user")) return;

  url.searchParams.delete("token");
  url.searchParams.delete("user");
  const cleanUrl = url.pathname + url.search + url.hash;
  window.history.replaceState({}, "", cleanUrl || "/");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const [token, setToken] = useState<string | null>(
    localStorage.getItem("chat_token")
  );

  const [loading, setLoading] = useState(true);

  const [socket, setSocket] = useState<Socket | null>(null);

  // -----------------------------
  // Restore existing login session
  // -----------------------------
  useEffect(() => {
    const initializeAuth = async () => {
      const oauthCallback = getOAuthCallbackFromUrl();

      if (oauthCallback) {
        localStorage.setItem("chat_token", oauthCallback.token);
        setToken(oauthCallback.token);

        try {
          const data = await authService.getMe();
          setUser(data.user);
        } catch {
          setUser(oauthCallback.user);
        }

        clearOAuthParamsFromUrl();
        setLoading(false);
        return;
      }

      const storedToken = localStorage.getItem("chat_token");

      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const data = await authService.getMe();

        setUser(data.user);
        setToken(storedToken);
      } catch (error) {
        console.error("Session expired:", error);

        localStorage.removeItem("chat_token");

        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // -----------------------------
  // Socket Connection
  // -----------------------------
  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    console.log("Creating Socket Connection...");

    const newSocket = io({
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on("connect", () => {
      console.log("✅ WebSocket Connected");

      newSocket.emit("register_user", user.id);
    });

    newSocket.on("disconnect", (reason) => {
      console.log("❌ WebSocket Disconnected:", reason);
    });

    newSocket.on("connect_error", (err) => {
      console.error("Socket Error:", err.message);
    });

    setSocket(newSocket);

    return () => {
      console.log("Cleaning socket...");

      newSocket.disconnect();
    };
  }, [user?.id]);

  // -----------------------------
  // Login
  // -----------------------------
  const login = async (payload: any) => {
    // NOTE: We intentionally do NOT touch the global `loading` flag here.
    // That flag drives PrivateRoute/PublicOnlyRoute in App.tsx, which would
    // unmount the Login page mid-request and wipe its local error/input
    // state. Login.tsx already tracks its own local `loading` for the
    // button spinner, so this is safe to remove.
    const data = await authService.login(payload);

    localStorage.setItem("chat_token", data.token);

    setToken(data.token);

    setUser(data.user);
  };

  // -----------------------------
  // Register
  // -----------------------------
  const register = async (payload: any) => {
    // Same reasoning as login(): keep this local to Register.tsx's own
    // `loading` state so the post-registration "Check Your Email" screen
    // doesn't get wiped by a PublicOnlyRoute remount.
    return await authService.register(payload);
  };

  // -----------------------------
  // Logout
  // -----------------------------
  const logout = () => {
    localStorage.removeItem("chat_token");

    if (socket) {
      socket.disconnect();
    }

    setSocket(null);
    setUser(null);
    setToken(null);
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        loading,
        socket,
        login,
        register,
        logout,
        updateUser,
        setUser,
        setToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}