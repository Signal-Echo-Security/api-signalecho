import { Catch, HttpException, Logger } from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { CustomException, resolveLocale } from "@signalecho/contracts";
import type { ErrorCategory } from "@signalecho/contracts";
import { messages } from "./messages.js";

const statusByCategory: Record<ErrorCategory, number> = {
  validation: 400,
  unauthenticated: 401,
  forbidden: 403,
  "not-found": 404,
  conflict: 409,
  "rate-limited": 429,
  unavailable: 503,
  internal: 500,
};

@Catch()
export class HttpExceptionBoundary implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionBoundary.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<{ headers: Record<string, string | undefined> }>();
    const response = http.getResponse<{ status(code: number): { type(type: string): { json(value: unknown): void } } }>();
    const requestedLocales = request.headers["accept-language"]?.split(",").map((item) => item.split(";")[0].trim()) ?? [];
    const locale = resolveLocale(requestedLocales);
    const exception = this.normalize(error);
    const status = statusByCategory[exception.info.category];
    const { code, module, messageKey } = exception.info;
    const [notFound, internal] = messages[locale];
    const message = messageKey === "http.notFound" ? notFound : internal;

    this.logger.warn({ event: "http.request_failed", code, module, status });
    response.status(status).type("application/problem+json").json({
      type: "about:blank", title: message, status, code, module, messageKey,
    });
  }

  private normalize(error: unknown): CustomException {
    if (error instanceof CustomException) return error;
    if (error instanceof HttpException && error.getStatus() === 404) {
      return new CustomException({
        code: "RESOURCE_NOT_FOUND", module: "http", messageKey: "http.notFound", category: "not-found",
      });
    }
    return new CustomException({
      code: "INTERNAL_ERROR", module: "http", messageKey: "http.internal", category: "internal",
    });
  }
}
