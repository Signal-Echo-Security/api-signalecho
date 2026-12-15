import type { ServiceHealth } from "../domain/service-health.js";

export class ReadProcessHealth {
  execute(): ServiceHealth {
    return { status: "ok" };
  }
}
