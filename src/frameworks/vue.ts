// import { ref, onMounted, onUnmounted } from "vue";
// import { WebSocketClient } from "../core";
// import { WebSocketConfig } from "../types";

// type UseWebSocketOptions = WebSocketConfig & {
//     onMessage?: (data: any) => void;
//     onOpen?: () => void;
//     onClose?: () => void;
//     onError?: (error: Event) => void;
// };

// export function usePulseWSVue(options: UseWebSocketOptions) {
//     const isConnected = ref(false);
//     const lastMessage = ref<any>(null);
//     let client: WebSocketClient | null = null;

//     const send = (data: any) => {
//         client?.send(data);
//     };

//     onMounted(() => {
//         client = new WebSocketClient(options);

//         client.onMessage((data) => {
//             lastMessage.value = data;
//             options.onMessage?.(data);
//         });

//         client.onOpen(() => {
//             isConnected.value = true;
//             options.onOpen?.();
//         });

//         client.onClose(() => {
//             isConnected.value = false;
//             options.onClose?.();
//         });

//         client.onError((error) => {
//             options.onError?.(error);
//         });

//         client.connect();
//     });

//     onUnmounted(() => {
//         client?.disconnect();
//     });

//     return {
//         isConnected,
//         lastMessage,
//         send,
//         client,
//     };
// }
