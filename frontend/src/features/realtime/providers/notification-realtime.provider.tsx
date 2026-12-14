import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import type {
  IncomingAssignmentChangedPayload,
  NotificationChangedPayload,
  NotificationSocketStatus,
} from "../../../lib/socket/notification-socket.types";
import { documentQueryKeys } from "../constants/document-query-keys";
import { notificationQueryKeys } from "../constants/notification-query-keys";
import { invalidateIncomingDocumentDetailsQueries } from "../handlers/incoming-document-details-invalidation.handler";
import { invalidateNotificationRelatedQueries } from "../handlers/notification-invalidation.handler";

interface NotificationRealtimeContextValue {
  status: NotificationSocketStatus;
  isConnected: boolean;
  joinIncomingDocument: (documentId: string) => void;
  leaveIncomingDocument: (documentId: string) => void;
}

interface NotificationRealtimeProviderProps {
  children: ReactNode;
  userId: string | null;
}

const NotificationRealtimeContext =
  createContext<NotificationRealtimeContextValue | null>(null);

const SOCKET_URL = import.meta.env.VITE_API_URL;

export function NotificationRealtimeProvider({
  children,
  userId,
}: NotificationRealtimeProviderProps) {
  const queryClient = useQueryClient();

  const socketRef = useRef<Socket | null>(null);
  const previousUserIdRef = useRef<string | null>(null);

  const [status, setStatus] = useState<NotificationSocketStatus>("disconnected");

  const invalidateAllQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: notificationQueryKeys.all,
      }),

      queryClient.invalidateQueries({
        queryKey: documentQueryKeys.incoming.all,
      }),

      queryClient.invalidateQueries({
        queryKey: documentQueryKeys.outgoing.all,
      }),

      queryClient.invalidateQueries({
        queryKey: documentQueryKeys.audits.all,
      }),
    ]);
  }, [queryClient]);

  const joinIncomingDocument = useCallback((documentId: string) => {
    socketRef.current?.emit("join:incoming-document", { documentId });
  }, []);

  const leaveIncomingDocument = useCallback((documentId: string) => {
    socketRef.current?.emit("leave:incoming-document", { documentId });
  }, []);

  useEffect(() => {
    if (!userId) {
      setStatus("disconnected");

      socketRef.current?.disconnect();
      socketRef.current = null;

      queryClient.removeQueries({
        queryKey: notificationQueryKeys.all,
      });

      previousUserIdRef.current = null;

      return;
    }

    // Remove notification cache when switching accounts.
    if (previousUserIdRef.current && previousUserIdRef.current !== userId) {
      queryClient.removeQueries({
        queryKey: notificationQueryKeys.all,
      });
    }

    previousUserIdRef.current = userId;

    setStatus("connecting");

    const socket = io(SOCKET_URL, {
      autoConnect: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    const handleConnect = () => {
      setStatus("connected");

      // Reconcile data that might have changed while disconnected.
      void invalidateAllQueries();
    };

    const handleDisconnect = () => {
      setStatus("disconnected");
    };

    const handleConnectError = (error: Error) => {
      setStatus("disconnected");

      if (import.meta.env.DEV) {
        console.error("Notification socket connection failed:", error.message);
      }
    };

    const handleNotificationChanged = (payload: NotificationChangedPayload) => {
      console.log("====================================");
      console.log("REALTIME NOTIFICATION RECEIVED");
      console.log("Notification ID:", payload?.notificationId);
      console.log("Notification Type:", payload?.type);
      console.log("Full Payload:", payload);
      console.log("====================================");
      if (!payload?.notificationId || !payload?.type) {
        return;
      }

      if (import.meta.env.DEV) {
        console.debug("Notification received:", payload.notificationId, payload.type);
      }

      void invalidateNotificationRelatedQueries(queryClient, payload.type);
    };

    const handleIncomingDocumentOnchange = (
      payload: IncomingAssignmentChangedPayload,
    ) => {
      if (!payload?.documentId) {
        return;
      }

      if (import.meta.env.DEV) {
        console.debug(
          "Incoming document assignment changed:",
          payload.documentId,
          payload.officeType,
        );
      }
      console.log("Connection: ", payload);

      // Delegate the query invalidation to the dedicated details-page handler so
      // both admin and division viewers of this document refetch their details
      // page queries, even when no notification is addressed to them.
      void invalidateIncomingDocumentDetailsQueries(queryClient, payload);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);

    socket.on("notification:changed", handleNotificationChanged);
    socket.on("incoming:on-changed", handleIncomingDocumentOnchange);

    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);

      socket.off("notification:changed", handleNotificationChanged);

      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }

      setStatus("disconnected");
    };
  }, [userId, queryClient, invalidateAllQueries]);

  const value: NotificationRealtimeContextValue = {
    status,
    isConnected: status === "connected",
    joinIncomingDocument,
    leaveIncomingDocument,
  };

  return (
    <NotificationRealtimeContext.Provider value={value}>
      {children}
    </NotificationRealtimeContext.Provider>
  );
}

export function useNotificationRealtime() {
  const context = useContext(NotificationRealtimeContext);

  if (!context) {
    throw new Error(
      "useNotificationRealtime must be used inside NotificationRealtimeProvider.",
    );
  }

  return context;
}
