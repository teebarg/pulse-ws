import { WebSocketClient } from "./core";

export type WebSocketConfig = {
    url: string;
    protocols?: string | string[];
    reconnect?: boolean;
    reconnectInterval?: number;
    reconnectAttempts?: number;
    heartbeatInterval?: number;
    debug?: boolean;
};

export type WebSocketContextType = {
    isConnected: boolean;
    lastMessage: any;
    send: (data: any) => void;
    subscribe: (handler: MessageHandler) => () => void;
    client: WebSocketClient | null;
};

export type MessageHandler = (data: any) => void;
export type EventHandler = () => void;
