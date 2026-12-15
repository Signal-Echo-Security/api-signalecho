import { Module } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { CommunityController } from "../adapters/http/community.controller.js";
import { HealthController } from "../adapters/http/health.controller.js";
import { COMMUNITY_STORE, CommunityAlerts } from "../application/community.js";
import type { CommunityStore } from "../application/community.js";
import { ReadProcessHealth } from "../application/health.js";
import { createCommunityStore } from "./community-store.js";
import type { CommunityDatabase } from "./community-store.js";

@Module({})
export class SignalEchoModule {
  static configure(database: CommunityDatabase): DynamicModule {
    return {
      module: SignalEchoModule,
      controllers: [HealthController, CommunityController],
      providers: [
        ReadProcessHealth,
        {
          provide: COMMUNITY_STORE,
          useFactory: () => createCommunityStore(database),
        },
        {
          provide: CommunityAlerts,
          useFactory: (store: CommunityStore | null) => new CommunityAlerts(store),
          inject: [COMMUNITY_STORE],
        },
      ],
    };
  }
}
