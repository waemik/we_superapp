// По умолчанию — тот же origin (wss через туннель, ws локально). Один адрес для UI/REST/WS.
// Для dev в браузере задай VITE_WS_URL=ws://localhost:3000/ws в apps/web/.env
const WS_BASE_URL = import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;

class WebSocketClient {
  constructor() {
    this.socket = null;
    this.token = null;
    this.spaceId = null;
    this.listeners = new Set();
    this.reconnectTimer = null;
    this.isConnecting = false;
  }

  connect(token) {
    if (!token) return;
    this.token = token;
    
    // If already connected or connecting, do nothing
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    if (this.isConnecting) return;
    this.isConnecting = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const wsUrl = `${WS_BASE_URL}?token=${encodeURIComponent(token)}`;
    console.log('Connecting to WebSocket:', wsUrl);
    
    try {
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        console.log('WebSocket connection established');
        this.isConnecting = false;
        
        // If we were already subscribed to a space, subscribe again on reconnection
        if (this.spaceId) {
          this.subscribe(this.spaceId);
        }
      };

      this.socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('WebSocket event received:', data);
          for (const listener of this.listeners) {
            listener(data);
          }
        } catch (err) {
          console.error('Error parsing WS message:', err);
        }
      };

      this.socket.onclose = (event) => {
        console.log('WebSocket connection closed. Code:', event.code, 'Reason:', event.reason);
        this.socket = null;
        this.isConnecting = false;
        
        // Attempt to reconnect if we still have a token
        if (this.token) {
          console.log('Reconnecting WS in 3 seconds...');
          this.reconnectTimer = setTimeout(() => this.connect(this.token), 3000);
        }
      };

      this.socket.onerror = (error) => {
        console.error('WebSocket error:', error);
        // close handler will handle reconnection
      };
    } catch (err) {
      console.error('WebSocket connection attempt failed:', err);
      this.isConnecting = false;
      if (this.token) {
        this.reconnectTimer = setTimeout(() => this.connect(this.token), 3000);
      }
    }
  }

  subscribe(spaceId) {
    this.spaceId = spaceId;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      const msg = { type: 'subscribe', space_id: spaceId };
      console.log('Sending WS subscribe:', msg);
      this.socket.send(JSON.stringify(msg));
    }
  }

  addListener(callback) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  disconnect() {
    this.token = null;
    this.spaceId = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    console.log('WebSocket disconnected manually');
  }
}

export const wsClient = new WebSocketClient();
