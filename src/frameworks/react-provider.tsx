import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { WebSocketClient } from "../core";
import { MessageHandler, WebSocketContextType } from "../types";

const WebSocketContext = createContext<WebSocketContextType | null>(null);

type WebSocketProviderProps = {
    children: ReactNode;
    url: string;
    protocols?: string | string[];
    reconnect?: boolean;
    reconnectInterval?: number;
    reconnectAttempts?: number;
    heartbeatInterval?: number;
    debug?: boolean;
    onOpen?: () => void;
    onClose?: () => void;
    onError?: (error: Event) => void;
};

export const WebSocketProvider = ({
    children,
    url,
    protocols,
    reconnect = true,
    reconnectInterval = 3000,
    reconnectAttempts = 10,
    heartbeatInterval = 30000,
    debug = false,
    onOpen,
    onClose,
    onError,
}: WebSocketProviderProps) => {
    const [isConnected, setIsConnected] = useState(false);
    const [lastMessage, setLastMessage] = useState<any>(null);
    const clientRef = useRef<WebSocketClient | null>(null);

    useEffect(() => {
        const client = new WebSocketClient({
            url,
            protocols,
            reconnect,
            reconnectInterval,
            reconnectAttempts,
            heartbeatInterval,
            debug,
        });

        clientRef.current = client;

        const unsubOpen = client.onOpen(() => {
            setIsConnected(true);
            onOpen?.();
        });

        const unsubClose = client.onClose(() => {
            setIsConnected(false);
            onClose?.();
        });

        const unsubError = client.onError((error) => {
            onError?.(error);
        });

        const unsubMessage = client.onMessage((data) => {
            setLastMessage(data);
        });

        client.connect();

        return () => {
            unsubOpen();
            unsubClose();
            unsubError();
            unsubMessage();
            client.disconnect();
        };
    }, [url]);

    const send = (data: any) => {
        clientRef.current?.send(data);
    };

    const subscribe = (handler: MessageHandler) => {
        if (!clientRef.current) return () => {};
        return clientRef.current.onMessage(handler);
    };

    const value: WebSocketContextType = {
        isConnected,
        lastMessage,
        send,
        subscribe,
        client: clientRef.current,
    };

    return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};

export function useWebSocket() {
    const context = useContext(WebSocketContext);

    if (!context) {
        throw new Error("useWebSocket must be used within WebSocketProvider");
    }

    return context;
}

export function useWebSocketSubscription<T = any>(filter?: (data: any) => boolean) {
    const { subscribe } = useWebSocket();
    const [messages, setMessages] = useState<T[]>([]);

    useEffect(() => {
        const unsubscribe = subscribe((data) => {
            if (!filter || filter(data)) {
                setMessages((prev) => [...prev, data]);
            }
        });

        return unsubscribe;
    }, [subscribe, filter]);

    return messages;
}
