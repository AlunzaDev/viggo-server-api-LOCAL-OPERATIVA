import { createBarrierGateway, createDeviceBindingPublisher } from "../../infrastructure/parking/socket-device-gateway";

export const barrierGateway = createBarrierGateway(async (id, payload) => {
  const { SocketServerPlugin } = await import("../sockets/socket-server.js");
  await (payload === undefined
    ? SocketServerPlugin.openBarrier(id)
    : SocketServerPlugin.openBarrier(id, payload));
});

export const deviceBindingPublisher = createDeviceBindingPublisher(async (payload) => {
  const { SocketServerPlugin } = await import("../sockets/socket-server.js");
  SocketServerPlugin.emitDeviceBindingUpdated(payload);
});
