import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway } from '@nestjs/websockets';
import type { IncomingMessage } from 'http';
import { WebSocket } from 'ws';

// 연결 주소: wss://spotto.yoon-g.cloud/api/ws?token={accessToken}
@WebSocketGateway({ path: '/api/ws' })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly log = new Logger(RealtimeGateway.name);
  // userId -> 그 사용자의 연결들 (앱을 여러 기기에서 켜 둘 수 있다)
  private readonly sockets = new Map<string, Set<WebSocket>>();

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: WebSocket, req: IncomingMessage) {
    const token = new URL(req.url ?? '', 'http://localhost').searchParams.get(
      'token',
    );

    let userId: string;
    try {
      if (!token) throw new Error('missing token');
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token);
      userId = String(payload.sub);
    } catch {
      client.close(4401, 'Unauthorized');
      return;
    }
    if (client.readyState !== WebSocket.OPEN) return;

    let set = this.sockets.get(userId);
    if (!set) {
      set = new Set();
      this.sockets.set(userId, set);
    }
    set.add(client);
    this.log.log(`connected user=${userId} (${set.size})`);

    // 30초마다 ping을 보내고, 응답이 없으면 연결을 끊는다
    let alive = true;
    client.on('pong', () => {
      alive = true;
    });
    const timer = setInterval(() => {
      if (!alive) {
        client.terminate();
        return;
      }
      alive = false;
      client.ping();
    }, 30000);

    client.on('close', () => {
      clearInterval(timer);
      set.delete(client);
      if (set.size === 0) this.sockets.delete(userId);
    });
  }

  // 여러 사용자에게 { event, data }를 JSON으로 보낸다
  sendToUsers(userIds: string[], event: string, data: unknown) {
    const payload = JSON.stringify({ event, data });
    for (const id of new Set(userIds.map(String))) {
      for (const s of this.sockets.get(id) ?? []) {
        if (s.readyState === WebSocket.OPEN) s.send(payload);
      }
    }
  }
}