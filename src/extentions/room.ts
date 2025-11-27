import { WebSocketClient } from "../core";
import { MessageHandler, WebSocketConfig } from "../types";

export class RoomWebSocketClient {
    private client: WebSocketClient;
    private currentRoom: string | null = null;
    private roomHandlers = new Map<string, Set<MessageHandler>>();

    constructor(config: WebSocketConfig) {
        this.client = new WebSocketClient(config);

        // Route messages to room-specific handlers
        this.client.onMessage((data) => {
            if (data.room && this.roomHandlers.has(data.room)) {
                this.roomHandlers.get(data.room)?.forEach((handler) => handler(data));
            }
        });
    }

    connect() {
        this.client.connect();
    }

    disconnect() {
        this.client.disconnect();
    }

    joinRoom(room: string) {
        this.currentRoom = room;
        this.client.send({ type: "join", room });
    }

    leaveRoom(room: string) {
        if (this.currentRoom === room) {
            this.currentRoom = null;
        }
        this.client.send({ type: "leave", room });
    }

    sendToRoom(room: string, data: any) {
        this.client.send({ ...data, room });
    }

    onRoomMessage(room: string, handler: MessageHandler) {
        if (!this.roomHandlers.has(room)) {
            this.roomHandlers.set(room, new Set());
        }
        this.roomHandlers.get(room)!.add(handler);

        return () => {
            this.roomHandlers.get(room)?.delete(handler);
        };
    }

    getClient() {
        return this.client;
    }
}
