import { EventHandler, MessageHandler, WebSocketConfig } from "./types";

export class WebSocketClient {
    private ws: WebSocket | null = null;
    public config: Required<WebSocketConfig>;
    private reconnectCount = 0;
    private reconnectTimer: NodeJS.Timeout | null = null;
    private heartbeatTimer: NodeJS.Timeout | null = null;
    private messageQueue: any[] = [];
    private messageHandlers = new Set<MessageHandler>();
    private openHandlers = new Set<EventHandler>();
    private closeHandlers = new Set<EventHandler>();
    private errorHandlers = new Set<(error: Event) => void>();

    constructor(config: WebSocketConfig) {
        this.config = {
            url: config.url,
            protocols: config.protocols ?? [],
            reconnect: config.reconnect ?? true,
            reconnectInterval: config.reconnectInterval ?? 3000,
            reconnectAttempts: config.reconnectAttempts ?? 10,
            heartbeatInterval: config.heartbeatInterval ?? 30000,
            debug: config.debug ?? false,
        };
    }

    connect() {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.log("Already connected");
            return;
        }

        try {
            this.ws = new WebSocket(this.config.url, this.config.protocols);
            this.setupEventHandlers();
        } catch (error) {
            this.log("Connection error:", error);
            this.handleReconnect();
        }
    }

    private setupEventHandlers() {
        if (!this.ws) return;

        this.ws.onopen = () => {
            this.log("Connected");
            this.reconnectCount = 0;
            this.flushMessageQueue();
            this.startHeartbeat();
            this.openHandlers.forEach((handler) => handler());
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.messageHandlers.forEach((handler) => handler(data));
            } catch {
                // Not JSON, pass raw data
                this.messageHandlers.forEach((handler) => handler(event.data));
            }
        };

        this.ws.onerror = (error) => {
            this.log("Error:", error);
            this.errorHandlers.forEach((handler) => handler(error));
        };

        this.ws.onclose = () => {
            this.log("Disconnected");
            this.stopHeartbeat();
            this.closeHandlers.forEach((handler) => handler());

            if (this.config.reconnect) {
                this.handleReconnect();
            }
        };
    }

    private handleReconnect() {
        if (this.reconnectCount >= this.config.reconnectAttempts) {
            this.log("Max reconnection attempts reached");
            return;
        }

        this.reconnectCount++;
        const delay = Math.min(this.config.reconnectInterval * Math.pow(2, this.reconnectCount - 1), 30000);

        this.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectCount})`);

        this.reconnectTimer = setTimeout(() => {
            this.connect();
        }, delay);
    }

    send(data: any) {
        const message = typeof data === "string" ? data : JSON.stringify(data);

        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(message);
        } else {
            this.log("Queueing message - not connected");
            this.messageQueue.push(message);
        }
    }

    private flushMessageQueue() {
        while (this.messageQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
            const message = this.messageQueue.shift();
            this.ws.send(message);
        }
    }

    private startHeartbeat() {
        this.stopHeartbeat();
        this.heartbeatTimer = setInterval(() => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                this.send({ type: "ping" });
            }
        }, this.config.heartbeatInterval);
    }

    private stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }

    disconnect() {
        this.config.reconnect = false;
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }
        this.stopHeartbeat();
        this.ws?.close();
        this.ws = null;
    }

    onMessage(handler: MessageHandler) {
        this.messageHandlers.add(handler);
        return () => this.messageHandlers.delete(handler);
    }

    onOpen(handler: EventHandler) {
        this.openHandlers.add(handler);
        return () => this.openHandlers.delete(handler);
    }

    onClose(handler: EventHandler) {
        this.closeHandlers.add(handler);
        return () => this.closeHandlers.delete(handler);
    }

    onError(handler: (error: Event) => void) {
        this.errorHandlers.add(handler);
        return () => this.errorHandlers.delete(handler);
    }

    getReadyState() {
        return this.ws?.readyState ?? WebSocket.CLOSED;
    }

    isConnected() {
        return this.ws?.readyState === WebSocket.OPEN;
    }

    private log(...args: any[]) {
        if (this.config.debug) {
            console.log("[WebSocket]", ...args);
        }
    }
}
