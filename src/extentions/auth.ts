import { WebSocketClient } from "../core";

export class AuthenticatedWebSocketClient extends WebSocketClient {
    private token: string | null = null;

    setToken(token: string) {
        this.token = token;
    }

    connect() {
        // Add token to URL before connecting
        if (this.token) {
            const url = new URL(this.config.url);
            url.searchParams.set("token", this.token);
            this.config.url = url.toString();
        }
        super.connect();
    }

    // Add custom authentication method
    authenticate(credentials: { username: string; password: string }) {
        this.send({
            type: "auth",
            ...credentials,
        });
    }
}
