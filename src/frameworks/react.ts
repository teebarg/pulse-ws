import { useEffect, useRef, useState } from "react";
import { WebSocketClient } from "../core";
import { WebSocketConfig } from "../types";

type UseWebSocketOptions = WebSocketConfig & {
    onMessage?: (data: any) => void;
    onOpen?: () => void;
    onClose?: () => void;
    onError?: (error: Event) => void;
};

export function usePulseWS(options: UseWebSocketOptions) {
    const [isConnected, setIsConnected] = useState(false);
    const [lastMessage, setLastMessage] = useState<any>(null);
    const clientRef = useRef<WebSocketClient | null>(null);

    useEffect(() => {
        const client = new WebSocketClient(options);
        clientRef.current = client;

        const unsubMessage = client.onMessage((data) => {
            setLastMessage(data);
            options.onMessage?.(data);
        });

        const unsubOpen = client.onOpen(() => {
            setIsConnected(true);
            options.onOpen?.();
        });

        const unsubClose = client.onClose(() => {
            setIsConnected(false);
            options.onClose?.();
        });

        const unsubError = client.onError((error) => {
            options.onError?.(error);
        });

        client.connect();

        return () => {
            unsubMessage();
            unsubOpen();
            unsubClose();
            unsubError();
            client.disconnect();
        };
    }, [options.url]); // Reconnect if URL changes

    const send = (data: any) => {
        clientRef.current?.send(data);
    };

    return {
        isConnected,
        lastMessage,
        send,
        client: clientRef.current,
    };
}
