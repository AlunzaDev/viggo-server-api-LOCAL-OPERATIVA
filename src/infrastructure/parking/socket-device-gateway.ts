import type { BarrierGateway, DeviceBindingPublisher, DeviceBindingUpdatedPayload } from "../../domain/ports/parking/device-gateway";

export const createBarrierGateway = (openBarrier: BarrierGateway["openBarrier"]): BarrierGateway => ({
  openBarrier: (moduloId, payload) =>
    payload === undefined ? openBarrier(moduloId) : openBarrier(moduloId, payload),
});

export const createDeviceBindingPublisher = (emit: (payload: DeviceBindingUpdatedPayload) => Promise<void>): DeviceBindingPublisher => ({ publish: emit });
