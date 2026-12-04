export interface RuntimeAccessTrackingPayload {
  kind: "ticket";
  ticketId: string;
  moduleId: string;
  mode?: "entrada" | "salida";
}

export interface OpenBarrierCommandPayload {
  msg?: string;
  accessTracking?: RuntimeAccessTrackingPayload;
}

export interface DeviceBindingUpdatedPayload {
  moduleId: string;
  fingerprint?: string;
  status: "APPROVED" | "REJECTED" | "PENDING" | "RESET";
  reason: string;
  timestamp: string;
}

export interface BarrierGateway {
  openBarrier(moduloId: string, payload?: OpenBarrierCommandPayload): Promise<void>;
}

export interface DeviceBindingPublisher {
  publish(payload: DeviceBindingUpdatedPayload): Promise<void>;
}
