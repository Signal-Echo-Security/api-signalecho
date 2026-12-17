# Signal Echo API guidance

- Follow the [hub guidance](https://github.com/Signal-Echo-Security/hub-signalecho/blob/develop/AGENTS.md).
- Keep domain and application independent of NestJS, HTTP and persistence. Compose adapters and framework wiring outside the application. Use transport-neutral CustomExceptions and localize safe errors at the HTTP boundary.
- Use iot.EraX api-auth and api-foundation for authoritative identity and company contracts. Keep personal and company incidents scoped independently. Call Maya behind an application port and redact input before forwarding it.
