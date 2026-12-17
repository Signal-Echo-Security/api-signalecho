import { CustomException, parseCommunitySubmission } from "@signalecho/contracts";
import type { CommunitySubmission, PublishedAlert } from "@signalecho/contracts";

export interface CommunityStore {
  submit(submission: CommunitySubmission): void | Promise<void>;
  published(): PublishedAlert[] | Promise<PublishedAlert[]>;
  ready(): void | Promise<void>;
}

export interface ModeratedCommunityStore extends CommunityStore {
  pending(): CommunitySubmission[] | Promise<CommunitySubmission[]>;
  publish(id: string, reviewedSummary: string): boolean | Promise<boolean>;
  reject(id: string): boolean | Promise<boolean>;
  onModuleDestroy(): void | Promise<void>;
}

export const COMMUNITY_STORE = Symbol("CommunityStore");

export class CommunityAlerts {
  constructor(private readonly store: CommunityStore | null) {}

  async submit(input: unknown): Promise<void> {
    const submission = parseCommunitySubmission(input);
    try {
      await this.getStore().submit(submission);
    } catch {
      throw this.unavailable();
    }
  }

  async list(): Promise<PublishedAlert[]> {
    try {
      return await this.getStore().published();
    } catch {
      throw this.unavailable();
    }
  }

  async ready(): Promise<void> {
    try {
      await this.store?.ready();
    } catch {
      throw this.unavailable();
    }
  }

  private getStore(): CommunityStore {
    if (this.store) return this.store;
    throw this.unavailable();
  }

  private unavailable(): CustomException {
    return new CustomException({
      code: "COMMUNITY_UNAVAILABLE", module: "community", category: "unavailable", messageKey: "http.internal",
    });
  }
}
