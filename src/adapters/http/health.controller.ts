import { Controller, Get, Inject } from "@nestjs/common";
import { CommunityAlerts } from "../../application/community.js";
import { ReadProcessHealth } from "../../application/health.js";

@Controller()
export class HealthController {
  constructor(
    @Inject(ReadProcessHealth) private readonly readHealth: ReadProcessHealth,
    @Inject(CommunityAlerts) private readonly community: CommunityAlerts,
  ) {}

  @Get("healthz")
  status() {
    return this.readHealth.execute();
  }

  @Get("readyz")
  async readiness() {
    await this.community.ready();
    return this.readHealth.execute();
  }
}
