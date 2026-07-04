import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    ReactNode,
} from "react";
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

    const createClient = useCallback(() => {
        return new WebSocketClient({
            url,
            protocols,
            reconnect,
            reconnectInterval,
            reconnectAttempts,
            heartbeatInterval,
            debug,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [url]);

    // Lazy-init at render time: children can call `subscribe` from their own
    // effects, and effects fire bottom-up (children before parents), so the
    // client must exist synchronously before this provider's own effect runs.
    if (!clientRef.current) {
        clientRef.current = createClient();
    }

    useEffect(() => {
        // Defensive re-create: React StrictMode (dev only) simulates an
        // unmount+remount by running cleanup then re-running this effect,
        // WITHOUT re-running the component's render function in between.
        // Our cleanup nulls clientRef.current on "unmount", so without this
        // check the simulated "remount" would run against a null client.
        if (!clientRef.current) {
            clientRef.current = createClient();
        }

        const client = clientRef.current;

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
            clientRef.current = null;
        };
    }, [createClient]);

    const send = useCallback((data: any) => {
        clientRef.current?.send(data);
    }, []);

    const subscribe = useCallback((handler: MessageHandler) => {
        if (!clientRef.current) return () => {};
        return clientRef.current.onMessage(handler);
    }, []);

    const value: WebSocketContextType = useMemo(
        () => ({
            isConnected,
            lastMessage,
            send,
            subscribe,
            client: clientRef.current,
        }),
        [isConnected, lastMessage, send, subscribe]
    );

    return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};

export function useWebSocket() {
    const context = useContext(WebSocketContext);

    if (!context) {
        throw new Error("useWebSocket must be used within WebSocketProvider");
    }

    return context;
}

export function useWebSocketMessage(handler: MessageHandler, deps: any[] = []) {
    const { subscribe } = useWebSocket();
    const handlerRef = useRef(handler);
    handlerRef.current = handler;

    useEffect(() => {
        return subscribe((data) => handlerRef.current(data));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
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