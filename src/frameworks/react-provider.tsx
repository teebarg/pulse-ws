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

    // Lazy-init: the client must exist synchronously on first render, not
    // only after the effect below runs. Child components can call
    // `subscribe` from their own effects, and effects fire bottom-up
    // (children before parents), so if the client were only created
    // inside this provider's useEffect, a child's first subscribe call
    // could silently no-op against a null client.
    const clientRef = useRef<WebSocketClient | null>(null);
    if (!clientRef.current) {
        clientRef.current = new WebSocketClient({
            url,
            protocols,
            reconnect,
            reconnectInterval,
            reconnectAttempts,
            heartbeatInterval,
            debug,
        });
    }

    useEffect(() => {
        const client = clientRef.current!;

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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [url]);

    const send = useCallback((data: any) => {
        clientRef.current?.send(data);
    }, []);

    const subscribe = useCallback((handler: MessageHandler) => {
        if (!clientRef.current) return () => { };
        return clientRef.current.onMessage(handler);
    }, []);

    // Memoized so consumers that only use `subscribe`/`send` (and never
    // read `isConnected`/`lastMessage`) don't re-render on every message.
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

/**
 * Fires `handler` for every message received while subscribed.
 * Does NOT replay the last message on mount, so it's safe to use in
 * components that remount often (e.g. route components) without
 * re-triggering side effects for stale/already-handled messages.
 *
 * `deps` controls when the subscription is torn down and re-created,
 * same as a normal useEffect dependency array.
 */
export function useWebSocketMessage(handler: MessageHandler, deps: any[] = []) {
    const { subscribe } = useWebSocket();
    const handlerRef = useRef(handler);
    handlerRef.current = handler;

    useEffect(() => {
        return subscribe((data) => handlerRef.current(data));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}

/**
 * Accumulates messages (optionally filtered) into state.
 * NOTE: pass a memoized `filter` (useCallback) if you provide one —
 * a new inline function every render will cause unsubscribe/resubscribe
 * on every render of the calling component.
 */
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