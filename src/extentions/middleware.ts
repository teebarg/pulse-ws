import { WebSocketClient } from "../core";

type Middleware = (data: any, next: () => void) => void;

export class MiddlewareWebSocketClient extends WebSocketClient {
    private middlewares: Middleware[] = [];

    use(middleware: Middleware) {
        this.middlewares.push(middleware);
        return this;
    }

    send(data: any) {
        let index = 0;
        const processedData = { ...data };

        const next = () => {
            if (index < this.middlewares.length) {
                const middleware = this.middlewares[index++];
                middleware(processedData, next);
            } else {
                super.send(processedData);
            }
        };

        next();
    }
}

// Example middleware
export const timestampMiddleware: Middleware = (data, next) => {
    data.timestamp = Date.now();
    next();
};

export const compressionMiddleware: Middleware = (data, next) => {
    if (JSON.stringify(data).length > 1000) {
        data.compressed = true;
        // Add your compression logic here
    }
    next();
};
