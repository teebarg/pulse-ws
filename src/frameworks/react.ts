import { useEffect, useRef, useState } from "react";
import { WebSocketClient } from "../core";
import { MessageHandler, WebSocketConfig } from "../types";

type UseWebSocketOptions = WebSocketConfig & {
    onMessage?: (data: any) => void;
    onOpen?: () => void;
    onClose?: () => void;
    onError?: (error: Event) => void;
};

export function usePulseWS(options: UseWebSocketOptions) {
    const [isConnected, setIsConnected] = useState(false);
    const [lastMessage, setLastMessage] = useState<any>(null);

    // Lazy-init so the client exists synchronously on first render,
    // not only after the effect runs. See note below on why this matters.
    const clientRef = useRef<WebSocketClient | null>(null);
    if (!clientRef.current) {
        clientRef.current = new WebSocketClient(options);
    }

    useEffect(() => {
        const client = clientRef.current!;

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
        const unsubError = client.onError((error) => options.onError?.(error));

        client.connect();

        return () => {
            unsubMessage();
            unsubOpen();
            unsubClose();
            unsubError();
            client.disconnect();
            clientRef.current = null;
        };
    }, [options.url]);

    const send = (data: any) => clientRef.current?.send(data);

    const subscribe = (handler: MessageHandler) => {
        // Client always exists now (created at render time), so this is
        // safe to call from a consumer's own useEffect regardless of
        // effect-ordering between provider and consumer.
        return clientRef.current?.onMessage(handler) ?? (() => { });
    };

    return { isConnected, lastMessage, send, subscribe, client: clientRef.current };
}
