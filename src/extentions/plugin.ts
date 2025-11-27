import { WebSocketClient } from "../core";

type Plugin = {
    name: string;
    onConnect?: (client: WebSocketClient) => void;
    onMessage?: (data: any, client: WebSocketClient) => void;
    onDisconnect?: (client: WebSocketClient) => void;
    methods?: Record<string, Function>;
};

export class PluggableWebSocketClient extends WebSocketClient {
    private plugins: Plugin[] = [];

    use(plugin: Plugin) {
        this.plugins.push(plugin);

        // Setup plugin hooks
        if (plugin.onConnect) {
            this.onOpen(() => plugin.onConnect!(this));
        }

        if (plugin.onMessage) {
            this.onMessage((data) => plugin.onMessage!(data, this));
        }

        if (plugin.onDisconnect) {
            this.onClose(() => plugin.onDisconnect!(this));
        }

        // Add plugin methods to client
        if (plugin.methods) {
            Object.entries(plugin.methods).forEach(([name, method]) => {
                (this as any)[name] = method.bind(this);
            });
        }

        return this;
    }
}

// Example plugins
export const LoggerPlugin: Plugin = {
    name: "logger",
    onConnect: (client) => console.log("🟢 Connected"),
    onMessage: (data) => console.log("📨 Received:", data),
    onDisconnect: () => console.log("🔴 Disconnected"),
};

export const RequestResponsePlugin: Plugin = {
    name: "request-response",
    methods: {
        request(this: WebSocketClient, data: any, timeout = 5000): Promise<any> {
            return new Promise((resolve, reject) => {
                const requestId = Math.random().toString(36).substring(7);
                const timeoutId = setTimeout(() => {
                    unsubscribe();
                    reject(new Error("Request timeout"));
                }, timeout);

                const unsubscribe = this.onMessage((response) => {
                    if (response.requestId === requestId) {
                        clearTimeout(timeoutId);
                        unsubscribe();
                        resolve(response);
                    }
                });

                this.send({ ...data, requestId });
            });
        },
    },
};
