import { ModuleEntity } from "../../entities/parking/module.entity";

export interface RemoteSupportDeviceResolutionResult {
  resolved: boolean;
  modulo?: ModuleEntity | null;
  reason?: string;
  targetIp?: string;
  candidates?: Array<{
    deviceId: string;
    name: string;
    ips: string[];
    groupId: string;
  }>;
}

export interface RemoteSupportSessionUrlResult {
  url: string;
  loginUrl: string;
  targetUrl: string;
  viewMode: number;
  expiresInSeconds: number;
  deviceId: string;
  deviceName: string;
}

export interface RemoteSupportProviderAdapter {
  resolveModuleDevice(
    moduleId: string,
  ): Promise<RemoteSupportDeviceResolutionResult>;
  createModuleSessionUrl(
    moduleId: string,
    viewModeInput?: unknown,
  ): Promise<RemoteSupportSessionUrlResult>;
}

export interface RemoteSupportProjectSessionResult {
  url: string;
  loginUrl: string;
  targetUrl: string;
  viewMode: number;
  expiresInSeconds: number;
  projectId: string;
  projectName: string;
}

export interface RemoteSupportProjectSessionProvider {
  createProjectSessionUrl(projectId: string): Promise<RemoteSupportProjectSessionResult>;
}
