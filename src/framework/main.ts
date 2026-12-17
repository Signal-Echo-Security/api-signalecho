import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { HttpExceptionBoundary } from "../adapters/http/exception.filter.js";
import { SignalEchoModule } from "./module.js";
import type { CommunityDatabase } from "./community-store.js";

export async function createApp(database: CommunityDatabase | string = {}) {
  const options = typeof database === "string" ? { sqliteFile: database } : database;
  const app = await NestFactory.create<NestExpressApplication>(
    SignalEchoModule.configure(options),
    { abortOnError: false },
  );
  app.useGlobalFilters(new HttpExceptionBoundary());
  return app;
}
